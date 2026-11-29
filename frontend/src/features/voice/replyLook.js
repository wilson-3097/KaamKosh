// One pure mapping from an answer of the voice loop to what a reply shows: the phone's bottom sheet
// and the web's panel card are both drawn from it. The 28 ids are the 20 states of the "replies" and
// "web-voice-states" boards plus the undrawn ones. No React in here.
import { pickLine, translate } from "@/i18n/index.jsx";
import { ago, dueText, money, monthDay, weekdayDate, whenShort } from "@/lib/format.js";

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
  which_job: ["info", "circle-help", "19", []],
  ask: ["info", "message-circle", "19", ["ok", "open_ask"]],
  removed: ["neutral", "undo-2", "19", ["ok"]],
  confirmed: ["success", "shield-check", "19", ["undo?", "ok"]],
  done: ["success", "check", "19", ["undo?", "ok"]],
  manager_only: ["neutral", "lock", "18", ["ok"]],
  job_closed: ["neutral", "lock", "18", ["ok"]],
  cant_undo: ["warning", "lock", "18", ["ok"]],
  nothing_to_undo: ["neutral", "undo-2", "18", ["ok"]],
  not_yet: ["neutral", "circle-help", "18", ["ok"]],
  not_understood: ["danger", "circle-help", "18", ["type", "speak"]],
};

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
export function replyId({ response = null, localError = null, team = false }) {
  const card = response?.card ?? null;
  const receipt = response?.receipt ?? null;
  const reason = receipt?.reason?.code ?? null;
  const warned = (code) => (receipt?.warnings ?? []).some((warning) => warning?.code === code);

  if (localError === "network" || (card?.kind === "error" && card.retry === true)) return "network";
  if (localError === "not_heard" || reason === "no_audio") return "not_heard";
  if (localError === "slow_down" || localError === "too_large" || localError === "not_saved") {
    return localError;
  }
  // "mic_blocked" is the text dock's banner, not a reply; and with no answer there is nothing to show.
  if (localError || !response) return null;

  if (card?.kind === "saved") {
    if (card.is_new && team) return "new_job";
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
    if (card.form === "yes_no")
      return card.choices?.[0]?.create === true ? "new_job_q" : "duplicate";
    return "which_job";
  }
  if (response.intent === "ask_hisaab") return "ask";
  if (card?.kind === "done") {
    if (response.intent === "undo") return "removed";
    if (response.intent === "confirm_jobs") return "confirmed";
    return "done";
  }
  if (reason === "not_allowed") return "manager_only";
  if (reason === "job_locked") return "job_closed";
  if (reason === "undo_refused") return "cant_undo";
  if (reason === "nothing_to_undo") return "nothing_to_undo";
  if (!receipt && card?.kind === "error" && response.intent === "undo") return "nothing_to_undo";
  if (reason === "not_available" || reason === "not_by_voice" || card === null) return "not_yet";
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
      if (job) {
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
    .filter((id) => id !== "speak" || micUsable)
    .map((id) => id.replace("?", ""));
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

/**
 * Everything a reply shows, worded, for one platform ("phone": the bottom sheet, "web": the panel
 * card). Null when there is nothing to show. See the typedef ReplyLook in the brief of step F4.
 */
export function replyLook({
  response = null,
  localError = null,
  waitMinutes = null,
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
  const id = replyId({ response, localError, team });
  if (!id) return null;
  const web = platform === "web";
  const t = (key, vars) => translate(lang, key, vars);
  const card = response?.card ?? null;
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
  };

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
      waitMinutes > 1 ? t("voice.slowDownMinutes", { n: waitMinutes }) : t("voice.slowDown");
  } else if (id === "too_large") {
    look.line = t("voice.tooLong");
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
  } else if (id === "new_job_q" || id === "duplicate") {
    look.choice = card.choices?.[0] ?? null;
  } else if (id === "job_closed") {
    // The panel on a job page shows this without a button (web-raju-job141).
    if (web && screen === "job") wanted = [];
  } else if (id === "not_understood") {
    if (card?.doubt) look.tone = "warning";
  }

  look.actions = actionsOf(wanted, { card, look, team, micUsable, web, t });
  return look;
}
