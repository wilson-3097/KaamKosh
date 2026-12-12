// One pure mapping from an answer of the voice loop to what a reply shows: the phone's bottom sheet
// and the web's panel card are both drawn from it. The 28 ids are the 20 states of the "replies" and
// "web-voice-states" boards plus the undrawn ones. No React in here.
import { LANG_NAMES, pickLine, translate } from "@/i18n/index.jsx";
import { ago, dueText, money, monthDay, rangeLabel, weekdayDate, whenShort } from "@/lib/format.js";

// id -> [tone, icon of the head, phone line size, actions]. "undo?" needs card.can_undo,
// "open_job?" needs the web, a team and a known job.
const BASE = {
  network: ["danger", "wifi-off", "18", ["type", "retry"]],
  not_heard: ["danger", "mic-off", "18", ["type", "speak"]],
  slow_down: ["warning", "clock", "18", ["retry"]],
  too_large: ["danger", "triangle-alert", "18", ["type", "speak"]],
  not_saved: ["danger", "triangle-alert", "18", ["ok"]],
  new_job: ["success", "plus", "19", ["undo?", "ok"]],
  no_amount: ["warning", "triangle-alert", "19", ["undo?", "ok"]],
  two_amounts: ["warning", "triangle-alert", "19", ["undo?", "ok"]],
  correction: ["primary", "pencil", "19", ["undo?", "ok"]],
  saved: ["success", "check", "19", ["undo?", "ok"]],
  history: ["info", "history", "19", ["open_job?", "ok"]],
  pending_answer: ["warning", "clock", "19", ["ok"]],
  matches: ["info", "circle-help", "19", []],
  count: ["info", "list", "19", ["ok"]],
  answer: ["info", "circle-help", "19", ["ok"]],
  new_job_q: ["info", "plus", "19", ["no", "yes"]],
  duplicate: ["warning", "triangle-alert", "19", ["no", "yes"]],
  money_check: ["warning", "triangle-alert", "19", ["no", "yes"]],
  which_job: ["info", "circle-help", "19", []],
  ask: ["info", "message-circle", "19", ["ok", "open_ask"]],
  removed: ["neutral", "undo-2", "19", ["ok"]],
  restored: ["success", "undo-2", "19", ["ok"]],
  confirmed: ["success", "shield-check", "19", ["undo?", "ok"]],
  done: ["success", "check", "19", ["undo?", "ok"]],
  manager_only: ["neutral", "lock", "18", ["ok"]],
  job_closed: ["neutral", "lock", "18", ["ok"]],
  cant_undo: ["warning", "lock", "18", ["ok"]],
  nothing_to_undo: ["neutral", "undo-2", "18", ["ok"]],
  not_yet: ["neutral", "circle-help", "18", ["ok"]],
  not_understood: ["danger", "circle-help", "18", ["type", "speak"]],
  // The gap screens: read-back endings, refusals, receipts of the newer intents.
  cancelled: ["neutral", "x", "19", ["ok"]],
  gave_up: ["danger", "triangle-alert", "19", ["type", "speak"]],
  drifted: ["warning", "triangle-alert", "19", ["speak"]],
  nothing_saved: ["neutral", "circle-help", "19", ["ok"]],
  not_allowed: ["neutral", "lock", "18", ["ok"]],
  discount: ["success", "indian-rupee", "19", ["undo?", "ok"]],
  edit_field: ["primary", "pencil", "19", ["undo?", "ok"]],
  schedule: ["primary", "calendar", "19", ["undo?", "ok"]],
  decided: ["success", "check", "19", ["undo?", "ok"]],
  job_removed: ["neutral", "x", "19", ["undo?", "ok"]],
  update_removed: ["neutral", "undo-2", "19", ["undo?", "ok"]],
  moved: ["primary", "undo-2", "19", ["undo?", "ok"]],
  status_answer: ["info", "car", "19", ["open_job!", "ok"]],
  mine_answer: ["info", "user", "19", ["ok"]],
  payment_noted: ["success", "wallet", "19", ["undo?", "ok"]],
  advance: ["success", "wallet", "19", ["undo?", "ok"]],
  repeat_payment: ["warning", "wallet", "19", ["add_again", "ok"]],
  speech_down: ["danger", "mic-off", "18", ["type"]],
  insight: ["info", "chart-column", "19", ["open_hisaab", "ok"]],
};
// The intents whose receipt has a card of its own (the receipt did not fail).
const INTENT_IDS = {
  cancel_held: "cancelled",
  edit_field: "edit_field",
  schedule: "schedule",
  decide: "decided",
  cost_decision: "decided",
  remove_job: "job_removed",
  remove_update: "update_removed",
  other_one: "moved",
  ask_status: "status_answer",
  ask_mine: "mine_answer",
};
// Refusals that say "nothing was saved" and give the reason in the server's own words.
const NOTHING_SAVED = new Set([
  "no_open_job",
  "job_unclear",
  "name_missing",
  "nothing_to_change",
  "nothing_to_decide",
  "already_answered",
  "reason_needed",
  "timed_out",
]);
// Changed values drawn as money.
const MONEY_FIELDS = new Set(["amount", "total", "discount", "paid", "advance", "due_amount"]);
// The cards that say no: the card's text is the server's reason.
const REFUSAL_IDS = new Set([
  "nothing_saved",
  "not_allowed",
  "manager_only",
  "job_closed",
  "cant_undo",
  "nothing_to_undo",
  "not_yet",
  "not_understood",
  "drifted",
]);
const NEXT_CHIPS = new Set(["say", "choose", "open_job", "open_chat", "ask_manager"]);
// An undo that brought a removed job back. Its card and receipt are those of an undo that removed something.
// shortcut: keyed on the server's own sentence (applyUndo), upgrade when the receipt says what came back
const RESTORED_LINE = "The job is back.";

const SAVED_IDS = new Set(["new_job", "no_amount", "two_amounts", "correction", "saved"]);
const HEARD_IDS = new Set(["history", "pending_answer", "count", "answer", "ask", "new_job"]);
const COUNT_LOOK = {
  late: ["danger", "triangle-alert"],
  parts: ["info", "package"],
  awaiting: ["primary", "shield-check"],
  open: ["info", "list"],
};
const STATUS_BADGE = {
  new: ["info", "plus"],
  in_progress: ["primary", "wrench"],
  waiting_parts: ["warning", "package"],
  completed: ["success", "check"],
};
const PAY_BADGE = {
  received: ["success", "wallet", "pay.paid"],
  pending: ["warning", "clock", "pay.pending"],
  partial: ["warning", "clock", "pay.partial"],
};
const ACTION_ICON = {
  undo: "undo-2",
  ok: "check",
  yes: "check",
  no: "x",
  type: "keyboard",
  speak: "mic",
  retry: "rotate-ccw",
  open_job: "chevron-right",
  open_ask: "chevron-right",
  add_again: "plus",
  open_hisaab: "chart-column",
  cancel_held: "x",
  save_held: "check",
};

const given = (value) => value !== null && value !== undefined && value !== "";
/** "a · b · c" of the parts that are there. */
const dot = (...parts) => parts.filter(given).join(" · ");
/** A changed value as text: a {hi,en} pair in the screen's language, anything else as it is. */
const textOf = (value, lang) =>
  value !== null && typeof value === "object"
    ? pickLine(lang, value)
    : given(value)
      ? String(value)
      : "";

/** Which of the 28 reply ids an answer is, or null when there is nothing to show. */
export function replyId({ response = null, localError = null, team = false, ending = null }) {
  const card = response?.card ?? null;
  const receipt = response?.receipt ?? null;
  const reason = receipt?.reason?.code ?? response?.refused?.code ?? null;
  const warned = (code) => (receipt?.warnings ?? []).some((warning) => warning?.code === code);
  const failed = receipt?.status === "failed";

  // How a read-back ended.
  if (ending === "cancelled" || ending === "gave_up" || ending === "drifted") {
    return ending === "cancelled" ? "cancelled" : ending;
  }
  // The speech services are down, or there is no microphone on the server: type instead.
  if (response && (reason === "no_mic" || (reason === "no_network" && card?.retry === true))) {
    return "speech_down";
  }
  if (response?.repeatPayment === true) return "repeat_payment";
  if (localError === "network" || (card?.kind === "error" && card.retry === true)) return "network";
  if (localError === "not_heard" || reason === "no_audio") return "not_heard";
  if (localError === "slow_down" || localError === "too_large" || localError === "not_saved") {
    return localError;
  }
  // "mic_blocked" is the text dock's banner, not a reply; and with no answer there is nothing to show.
  if (localError || !response) return null;

  const answered = card !== null && card.kind !== "question" && card.kind !== "error";
  if (!failed && answered && INTENT_IDS[response.intent]) {
    return INTENT_IDS[response.intent];
  }
  if (!failed && answered && response.insight) return "insight";

  if (card?.kind === "saved") {
    if (card.is_new && team) return "new_job";
    if (card.amount_kind === "discount") return "discount";
    if (card.amount_kind === "payment" && card.job?.confirmed === true) return "payment_noted";
    if (card.amount_kind === "payment" && receipt?.money?.total === 0 && receipt.money.paid > 0) {
      return "advance";
    }
    // Older answers carry no receipt: the note alone says something was unclear.
    const noted = !receipt && given(card.note);
    if (warned("amount_unclear") || (noted && !given(card.amount))) return "no_amount";
    if (warned("two_amounts") || (noted && given(card.amount))) return "two_amounts";
    if (given(card.old_amount)) return "correction";
    return "saved";
  }
  if (card?.kind === "answer") {
    const about = card.about ?? null;
    if (about?.kind === "history" && (about.customer || about.vehicle)) return "history";
    if (about?.kind === "pending") return "pending_answer";
    if (about?.kind === "matches") return "matches";
    if ((card.list ?? []).some((row) => row?.job)) return "count";
    return "answer";
  }
  if (card?.kind === "question") {
    if (card.form === "yes_no" && card.about === "money") return "money_check";
    if (card.form === "yes_no")
      return card.choices?.[0]?.create === true ? "new_job_q" : "duplicate";
    return "which_job";
  }
  if (response.intent === "ask_hisaab" && !failed) return "ask";
  if (card?.kind === "done") {
    if (response.intent === "undo") {
      return response.reply?.en === RESTORED_LINE ? "restored" : "removed";
    }
    if (response.intent === "confirm_jobs") return "confirmed";
    return "done";
  }
  if (reason === "not_allowed") {
    return response.refused && response.intent !== "ask_hisaab" ? "not_allowed" : "manager_only";
  }
  if (reason === "job_locked") return "job_closed";
  if (reason === "undo_refused") return "cant_undo";
  if (reason === "nothing_to_undo") return "nothing_to_undo";
  if (!receipt && card?.kind === "error" && response.intent === "undo") return "nothing_to_undo";
  if (response.refused && NOTHING_SAVED.has(reason)) return "nothing_saved";
  if (reason === "not_available" || reason === "not_by_voice" || card === null) return "not_yet";
  if (response.refused && reason !== "not_understood") return "nothing_saved";
  return "not_understood";
}

/** Which count a count answer is, read from its rows' own jobs: late, parts, awaiting or open. */
export function countKind(rows, reply) {
  const jobs = (rows ?? []).map((row) => row?.job).filter(Boolean);
  if (jobs.length === 0) return "open";
  const late = jobs.every((job) => job.overdue === true);
  const parts = jobs.every((job) => job.status === "waiting_parts");
  if (late && parts) return /late/i.test(reply?.en ?? "") ? "late" : "parts";
  if (late) return "late";
  if (parts) return "parts";
  if (jobs.every((job) => job.status === "completed" && job.confirmed !== true)) return "awaiting";
  return "open";
}

function statusBadge(status, t) {
  const [tone, icon] = STATUS_BADGE[status] ?? ["neutral", "list"];
  return { tone, icon, label: t(`status.${status}`) };
}

function payBadge(payment, t) {
  const [tone, icon, key] = PAY_BADGE[payment] ?? PAY_BADGE.pending;
  return { tone, icon, label: t(key) };
}

/** "141 Sharma ji · Swift" in a service centre, the customer's name for a solo worker. */
function jobTitle(job, { team, t }) {
  if (!job) return "";
  if (!team) return job.customer || t("reply.noCustomer");
  return [job.number, dot(job.customer, job.vehicle)].filter(given).join(" ");
}

/** The label and value rows of a plain save. */
function savedFacts(card, { team, lang, web, t }) {
  const job = card.job ?? {};
  const changed = (field) =>
    textOf((card.changes ?? []).find((change) => change?.field === field)?.value, lang);
  const facts = [];
  const add = (key, label, value, more = {}) =>
    facts.push({ key, label: t(`reply.fact.${label}`), value, suffix: null, badge: null, ...more });

  if (team) add("job", "job", dot(job.number, job.customer, job.vehicle));
  else if (job.customer) add("customer", "customer", dot(job.customer, job.place));
  if (changed("diagnosis")) add("finding", "finding", changed("diagnosis"));
  if (team && changed("needs")) add("need", "need", changed("needs"));
  if (changed("work_done")) add("work", "work", changed("work_done"));

  const hasAmount = given(card.amount);
  const estimate = card.amount_kind === "estimate";
  if (hasAmount) {
    const label = estimate ? "estimate" : "amount";
    if (!web) {
      add("amount", label, money(card.amount), { suffix: estimate ? t("reply.notAdded") : null });
    } else if (estimate) {
      add("amount", label, `${money(card.amount)} ${t("reply.notAdded.web")}`);
    } else if (card.payment) {
      add("amount", label, `${money(card.amount)} · ${t(`reply.payWord.${card.payment}`)}`);
    } else {
      add("amount", label, money(card.amount));
    }
  }
  if (card.payment) {
    const badge = payBadge(card.payment, t);
    if (!web) add("payment", "payment", "", { badge });
    else if (!hasAmount) add("payment", "payment", badge.label);
  }
  if (team && card.status) {
    const badge = statusBadge(card.status, t);
    if (web) add("status", "status", badge.label);
    else add("status", "status", "", { badge });
  }
  return facts;
}

/** A new job: chips on the phone, fact rows on the web. */
function newJobExtras(card, { lang, web, now, t }) {
  const job = card.job ?? {};
  if (!web) {
    const status = statusBadge(card.status ?? job.status, t);
    const chips = [{ key: "status", ...status }];
    if (job.assignee)
      chips.push({ key: "assignee", tone: "neutral", icon: "user", label: job.assignee });
    if (job.due) {
      const label = dueText(lang, job.due, now, { phrase: true });
      chips.push({ key: "due", tone: "neutral", icon: "calendar", label });
    }
    return { chips, facts: [] };
  }
  const rows = [
    ["vehicle", dot(job.customer, job.vehicle)],
    ["complaint", pickLine(lang, card.line)],
    ["with", job.assignee ?? ""],
    ["due", job.due ? weekdayDate(lang, job.due) : ""],
  ];
  const facts = rows
    .filter(([, value]) => given(value))
    .map(([key, value]) => ({
      key,
      label: t(`reply.fact.${key}`),
      value,
      suffix: null,
      badge: null,
    }));
  return { chips: [], facts };
}

/** Past work of a customer (solo) or a vehicle (team). */
function historyParts(response, { team, lang, web, now, t, numberOf }) {
  const card = response.card;
  const about = card.about;
  const list = card.list ?? [];
  // The job that is open right now, if the answer has one: its latest update is the note.
  // The list has one row per job, newest first, and about.count counts only the earlier visits: a
  // first row beyond that count is the open job, even when its row carries no status.
  const earlier = Number.isFinite(about?.count) ? about.count : null;
  const byStatus = list.find(
    (row) => given(row?.job_id) && row.status && row.status !== "completed",
  );
  const byCount =
    earlier !== null &&
    list.length > earlier &&
    given(list[0]?.job_id) &&
    list[0].status !== "completed"
      ? list[0]
      : null;
  const open = team ? (byStatus ?? byCount) : null;
  let job = null;
  if (open) {
    const known = response.receipt?.job ?? null;
    const number =
      open.job?.number ??
      (known && known.id === open.job_id ? known.number : null) ??
      numberOf?.(open.job_id) ??
      null;
    job = { id: open.job_id, number: number ?? null };
  }
  let title = team ? dot(about.customer, about.vehicle) : dot(about.customer, about.place);
  if (web && given(job?.number)) title = dot(title, job.number);
  const subtitle = !web && given(job?.number) ? t("reply.history.job", { n: job.number }) : null;
  let note = null;
  if (!web && open) {
    const amount = !given(open.amount)
      ? ""
      : open.amount_kind === "estimate"
        ? `${t("reply.estimateWord")} ${money(open.amount)}`
        : money(open.amount);
    const when = open.at ? whenShort(lang, open.at, now) : "";
    note = { icon: "wrench", text: dot(open.author, when, amount) };
  }
  const visits = list
    .filter((row) => row && row !== open && row.amount_kind !== "cost")
    .map((row, index) => ({
      key: String(index),
      date: row.at ? monthDay(lang, row.at) : "",
      work: pickLine(lang, row.text) || row.title || "",
      amount: given(row.amount) ? money(row.amount) : "",
    }));
  return { title, subtitle, note, visits, job };
}

/** The rows to tap of a matches, count, pending or which-job reply. */
function rowsOf(id, card, { kind, team, lang, web, meName, now, t }) {
  const key = (jobId, index) => String(jobId ?? index);
  if (id === "which_job") {
    return (card.choices ?? []).map((choice, index) => {
      const job = choice.job ?? null;
      let subtitle = "";
      // A payment with several unpaid jobs: what each one still owes.
      const owing = (card.choices ?? []).every((item) => item.job?.due_amount > 0);
      if (job && owing) {
        subtitle = t("gap.dueAmount", { amount: money(job.due_amount) });
      } else if (job) {
        const who = team ? job.assignee : null;
        const when = job.at ? ago(lang, job.at, now) : "";
        const shown = web && who && who === meName ? t("reply.you") : who;
        subtitle = [shown, when].filter(given).join(web ? ", " : " · ");
      }
      return {
        key: key(choice.job_id, index),
        title: job ? jobTitle(job, { team, t }) : pickLine(lang, choice.title_t ?? choice.title),
        subtitle,
        kind: "choose",
        jobId: choice.job_id ?? null,
        choice,
      };
    });
  }
  const list = card.list ?? [];
  if (id === "pending_answer") {
    return list.map((row, index) => ({
      key: key(row.job_id, index),
      title: row.job ? jobTitle(row.job, { team, t }) : row.title || "",
      subtitle: dot(
        given(row.amount) ? money(row.amount) : "",
        row.at ? monthDay(lang, row.at) : "",
      ),
      kind: "open",
      jobId: row.job_id ?? row.job?.id ?? null,
      choice: null,
    }));
  }
  // matches and count: only rows that carry a job.
  return list
    .filter((row) => row?.job)
    .map((row, index) => {
      const job = row.job;
      const due = job.due
        ? t("reply.row.due", { date: monthDay(lang, job.due, { short: true }) })
        : "";
      return {
        key: key(job.id, index),
        title: jobTitle(job, { team, t }),
        subtitle: kind === "late" ? dot(job.assignee, due) : pickLine(lang, job.work),
        kind: "open",
        jobId: job.id,
        choice: null,
      };
    });
}

function actionsOf(wanted, { card, look, team, micUsable, web, t }) {
  const ids = wanted
    .filter((id) => id !== "undo?" || card?.can_undo === true)
    .filter((id) => id !== "open_job?" || (web && team && look.job))
    .filter((id) => id !== "open_job!" || look.job)
    .filter((id) => id !== "speak" || micUsable)
    .map((id) => id.replace(/[?!]/, ""));
  const label = (id) => {
    if (id === "ok") return t(web ? "reply.action.ok.web" : "reply.action.ok");
    if (id === "open_ask") return t("reply.seeAnswer");
    if (id === "open_job") {
      return given(look.job?.number)
        ? t("reply.action.openJob", { n: look.job.number })
        : t("reply.action.openJob.plain");
    }
    return t(`reply.action.${id}`);
  };
  return ids.map((id, index) => ({
    id,
    label: label(id),
    icon: ACTION_ICON[id],
    primary: index === ids.length - 1,
  }));
}

/** One changed value as text: money, a weekday, a status word, a name; "" for nothing. */
function changeText(field, value, { lang, t }) {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "object") return pickLine(lang, value);
  if (MONEY_FIELDS.has(field) && Number.isFinite(Number(value))) return money(Number(value));
  if (field === "due" && /^\d{4}-\d{2}-\d{2}/.test(String(value))) {
    return weekdayDate(lang, value).split(",")[0];
  }
  if (field === "status") return t(`status.${value}`);
  if (field === "payment") {
    const key = { received: "pay.paid", pending: "pay.pending", partial: "pay.partial" }[value];
    return key ? t(key) : String(value);
  }
  return String(value);
}

/** The rows of "What changed": the receipt's changes as label, before and after. */
function changesOf(receipt, { lang, t }) {
  return (receipt?.changes ?? [])
    .filter((change) => change && change.field !== "amount_kind" && change.label)
    .map((change, index) => ({
      key: `${change.field}-${index}`,
      field: change.field,
      label: pickLine(lang, change.label) || change.field,
      before: changeText(change.field, change.before, { lang, t }),
      after: changeText(change.field, change.after, { lang, t }),
    }))
    .filter((row) => row.before !== "" || row.after !== "");
}

/** A hint or a label that may be a { hi, en } line or a plain string, as one sentence to send. */
const sentenceOf = (line) =>
  typeof line === "string" ? line : (line?.en ?? line?.hi ?? Object.values(line ?? {})[0] ?? "");

/** The chips of receipt.next that are drawn (Undo, Save and Cancel have buttons of their own). */
function nextChipsOf(receipt, lang) {
  return (receipt?.next ?? [])
    .filter((item) => item && NEXT_CHIPS.has(item.action))
    .map((item, index) => {
      const hint = item.action === "say" ? sentenceOf(item.hint) : null;
      const label = pickLine(lang, item.label) || (hint ? `“${hint}”` : "");
      return {
        key: `${item.action}-${index}`,
        action: item.action,
        label,
        text: hint ?? item.text ?? null,
        jobId: item.job_id ?? null,
        create: item.create === true,
      };
    })
    .filter((chip) => chip.label || chip.text);
}

/** The period of an insight result, in the screen's language. */
function insightPeriod(result, lang) {
  const period = result?.period ?? result?.now?.period ?? null;
  if (!period) return { title: "", range: "" };
  const own = period[`label_${lang}`] ?? period.label_en ?? period.label_hi ?? "";
  const range =
    period.from && period.to ? rangeLabel(lang, period.from, period.to, { year: false }) : "";
  return { title: own, range };
}

/**
 * The look of the read-back card ("Saving in 4 s"): `held` is the provider's `held`. The title,
 * the countdown, the server's line and the two buttons, worded. Never null for a held sentence.
 */
export function heldLook({ held, lang, speechLang = "hi" }) {
  const t = (key, vars) => translate(lang, key, vars);
  const busy = held.status !== "waiting";
  const title =
    held.status === "saving"
      ? t("gap.hold.saving")
      : held.status === "cancelling"
        ? t("gap.hold.cancelling")
        : t("gap.hold.title", { n: held.secondsLeft });
  const heard = held.response?.heard ?? null;
  const review = held.review?.required === true;
  return {
    id: "held",
    // A check is asked for: no countdown, the person taps Save.
    review,
    title: review && !busy ? t("voice.review.check") : title,
    busy,
    secondsLeft: held.secondsLeft,
    fraction: held.fraction,
    ringLabel: t("gap.hold.title", { n: held.secondsLeft }),
    hint: review ? "" : t("gap.hold.hint"),
    line: pickLine(lang, held.line),
    heardSpans: heard?.text ? heard : null,
    heardLabel: heardLabel({ speechLang, wrong: false, t }),
    actions: [
      { id: "cancel_held", label: t("gap.hold.cancel"), icon: "x", primary: false },
      { id: "save_held", label: t("gap.hold.saveNow"), icon: "check", primary: true },
    ],
  };
}

/** "Heard", "Heard · set to தமிழ்". */
function heardLabel({ speechLang, wrong, t }) {
  if (wrong) return t("gap.heard.setTo", { lang: LANG_NAMES[speechLang] });
  return t("gap.heard");
}

/**
 * Everything a reply shows, worded, for one platform ("phone": the bottom sheet, "web": the panel
 * card). Null when there is nothing to show. See the typedef ReplyLook in the brief of step F4.
 */
export function replyLook({
  response = null,
  localError = null,
  waitMinutes = null,
  waitSeconds = null,
  ending = null,
  speechLang = "hi",
  lang,
  team = false,
  micUsable = true,
  platform,
  screen = "jobs",
  keptRecording = false,
  meName = null,
  now = new Date(),
  numberOf = null,
}) {
  const id = replyId({ response, localError, team, ending });
  if (!id) return null;
  const web = platform === "web";
  const t = (key, vars) => translate(lang, key, vars);
  const card = response?.card ?? null;
  const receipt = response?.receipt ?? null;
  const reply = pickLine(lang, response?.reply);
  const [tone, icon, lineSize, base] = BASE[id];
  let wanted = base;

  const look = {
    id,
    tone,
    icon,
    title: t(`reply.title.${id}`),
    subtitle: null,
    line: reply,
    lineSize,
    heard: null,
    facts: [],
    chips: [],
    note: null,
    visits: [],
    rows: [],
    actions: [],
    job: null,
    choice: null,
    // The gap screens (null or empty when the server sent nothing for them):
    heardSpans: null, // { text, spans } of what was understood, with heardLabel
    heardLabel: null,
    replyNote: null, // "Reply is in English because you spoke Kannada."
    wrongLang: null, // { current, currentName, heardLang }: "Wrong language? Change it here"
    changes: [], // "What changed": { key, field, label, before, after }
    changesTitle: null,
    quietNote: null, // amount_unusual, the server's words, beside Undo
    warnings: [], // { code, text }
    nextChips: [], // { key, action, label, text, jobId, create }
    again: null, // the repeat-payment guard: { text } to send for "Add again"
    insight: null, // { range } under the title
    lateSave: false, // saved after nobody answered the read-back
    payBadge: null, // { tone, icon, label }: "Part paid", beside the title
    itemRows: [], // the bill's lines: { key, label, value }
    moneyRows: [], // Total, Received, Still due: { key, label, value }
  };

  const wrong = false; // nobody picks a speaking language: whatever was said is heard
  if (response?.heard?.text) {
    look.heardSpans = response.heard;
    look.heardLabel = heardLabel({ speechLang, wrong, t });
  }
  // The server's reason is the card's own text, whatever refused.
  const refusedText = response?.refused?.text ? pickLine(lang, response.refused.text) : "";
  const said = pickLine(lang, response?.transcript);
  if (HEARD_IDS.has(id) && said) look.heard = `“${said}”`;
  if (SAVED_IDS.has(id) && card?.job)
    look.job = { id: card.job.id, number: card.job.number ?? null };

  if (id === "network") {
    if (keptRecording) look.line = t(web ? "reply.network.short" : "reply.network.kept");
    else look.line = reply || t("reply.network");
  } else if (id === "not_heard") {
    if (localError) look.line = t(web ? "voice.notHeard.web" : "voice.notHeard");
  } else if (id === "slow_down") {
    look.line =
      waitMinutes > 1
        ? t("voice.slowDownMinutes", { n: waitMinutes })
        : waitSeconds > 0
          ? t("gap.slowDownSeconds", { n: waitSeconds })
          : t("voice.slowDown");
  } else if (id === "too_large") {
    look.tone = "warning";
    look.icon = "clock";
    look.line = t("gap.tooLong");
  } else if (id === "not_saved") {
    look.line = t("voice.notSaved");
  } else if (id === "new_job") {
    look.title = t("reply.title.new_job", { n: card.job?.number ?? "" });
    Object.assign(look, newJobExtras(card, { lang, web, now, t }));
  } else if (id === "saved") {
    look.facts = savedFacts(card, { team, lang, web, t });
  } else if (id === "history") {
    Object.assign(look, historyParts(response, { team, lang, web, now, t, numberOf }));
  } else if (id === "pending_answer") {
    look.title = t("reply.title.pending_answer", { amount: money(card.about?.total ?? 0) });
    look.rows = rowsOf(id, card, { team, lang, web, meName, now, t });
  } else if (id === "matches") {
    look.rows = rowsOf(id, card, { team, lang, web, meName, now, t });
    look.title = t("reply.title.matches", { n: look.rows.length });
  } else if (id === "count") {
    const kind = countKind(card.list, response.reply);
    [look.tone, look.icon] = COUNT_LOOK[kind];
    look.rows = rowsOf(id, card, { kind, team, lang, web, meName, now, t });
    const titleKey =
      kind === "parts" && web ? "reply.title.count.parts.web" : `reply.title.count.${kind}`;
    look.title = t(titleKey, { n: look.rows.length });
    if (web) wanted = [];
  } else if (id === "which_job") {
    // The server's line is sometimes only the title again: say what to do instead.
    const plain = (text) => text.toLowerCase().replace(/[\s?]/g, "");
    if (plain(reply) === plain(look.title) || plain(reply) === plain("कौन सा जॉब")) {
      look.line = t("reply.line.which_job");
    }
    look.rows = rowsOf(id, card, { team, lang, web, meName, now, t });
  } else if (id === "new_job_q" || id === "duplicate" || id === "money_check") {
    look.choice = card.choices?.[0] ?? null;
    // the check line is the question; the card says nothing is saved yet
    if (id === "money_check") {
      look.line = pickLine(lang, look.choice?.title_t) || look.line;
      look.note = t("sense.note");
    }
  } else if (id === "job_closed") {
    // The panel on a job page shows this without a button (web-raju-job141).
    if (web && screen === "job") wanted = [];
  } else if (id === "not_understood") {
    if (card?.doubt) look.tone = "warning";
  } else if (id === "cancelled") look.line = reply || t("gap.held.cancelled");
  else if (id === "gave_up") look.line = t("gap.held.gaveUp");
  else if (id === "speech_down") look.line = t("gap.speechDown");
  else if (id === "repeat_payment") {
    const raw = response.transcript;
    const sentence = typeof raw === "string" ? raw : (raw?.en ?? raw?.hi ?? said);
    look.again = { text: `${sentence} phir se`.trim() };
  } else if (id === "status_answer") {
    const row = (card?.list ?? []).find((item) => item?.job) ?? null;
    const job = row?.job ?? response.receipt?.job ?? null;
    if (job) {
      look.job = { id: job.id, number: job.number ?? null };
      look.title = team
        ? dot(job.vehicle ?? job.customer, job.number)
        : (job.customer ?? look.title);
    }
  } else if (id === "insight") {
    const period = insightPeriod(response.insight.result, lang);
    look.line = pickLine(lang, response.insight.reply) || look.line;
    look.title = period.title || look.title;
    look.insight = { range: dot(period.range, t("gap.insight.same")) };
  } else if (id === "decided") {
    const after = String(
      (receipt?.changes ?? []).find((change) => change?.field === "decision")?.after ?? "",
    );
    look.title = t(
      /declin|reject|sent_back|refus|^no/i.test(after)
        ? "reply.title.decided.declined"
        : "reply.title.decided.approved",
    );
  } else if (id === "edit_field") {
    const field = receipt?.changes?.[0]?.field;
    if (field === "phone" || field === "place") look.title = t(`reply.title.edit_field.${field}`);
  }

  if (refusedText && REFUSAL_IDS.has(id)) look.line = refusedText;
  if (response?.drifted === true && !look.line) look.line = reply;

  // The receipt: what changed (before to after), the quiet warning, the next chips.
  const rows = changesOf(receipt, { lang, t });
  const sheet = new Set(["edit_field", "schedule", "discount", "correction"]);
  if (rows.length > 0 && (sheet.has(id) || rows.some((row) => row.before !== ""))) {
    look.changes = rows;
    look.changesTitle = t("gap.changes");
    if (id === "correction") look.title = t("reply.title.changed");
  }
  look.warnings = (receipt?.warnings ?? [])
    .filter((warning) => warning?.text)
    .map((warning) => ({ code: warning.code, text: pickLine(lang, warning.text) }));
  look.quietNote = look.warnings.find((warning) => warning.code === "amount_unusual")?.text ?? null;
  look.nextChips = nextChipsOf(receipt, lang);
  const money_ = receipt?.money ?? null;
  const payment = card?.payment ?? money_?.payment ?? null;
  if (payment && (SAVED_IDS.has(id) || id === "advance" || id === "payment_noted")) {
    look.payBadge = payBadge(payment, t);
  }
  if ((receipt?.items ?? []).length > 0 && money_ && SAVED_IDS.has(id)) {
    look.itemRows = receipt.items.map((item, index) => ({
      key: String(item.id ?? index),
      label: item.description,
      value: money(item.amount),
    }));
    look.moneyRows = [
      { key: "total", label: t("gap.money.total"), value: money(money_.total) },
      ...(money_.paid > 0
        ? [{ key: "paid", label: t("gap.money.paid"), value: money(money_.paid) }]
        : []),
      ...(money_.due_amount > 0
        ? [{ key: "due", label: t("gap.money.due"), value: money(money_.due_amount) }]
        : []),
    ];
  }
  if (ending === "no_answer") {
    look.lateSave = true;
    look.line = t("gap.held.noAnswer", { line: look.line });
  }

  look.actions = actionsOf(wanted, { card, look, team, micUsable, web, t });
  return look;
}
