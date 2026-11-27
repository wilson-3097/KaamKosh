// What the API returns, worked out from the stored rows: job summaries, timelines, the summaries.

import { istDay } from "@/lib/format.js";
import { dayPlus } from "./db.js";

const byId = (list, id) => (id === null || id === undefined ? null : list.find((x) => x.id === id));

export const isLive = (update) => !update.deleted_at;

/** The updates of a job, oldest first. */
export function updatesOf(db, jobId) {
  return db.updates.filter((u) => u.job_id === jobId).sort((a, b) => a.id - b.id);
}

/** Join lines with ", " on both sides. Null when there is nothing. */
export function joinLines(lines) {
  const present = lines.filter(Boolean);
  if (present.length === 0) return null;
  return { hi: present.map((l) => l.hi).join(", "), en: present.map((l) => l.en).join(", ") };
}

/** The short line of an update: work done or the finding, then the need. */
export function workLine(update) {
  return joinLines([update.work_done ?? update.diagnosis, update.needs]);
}

/** The backend's total: the last "total" plus charges after it, else all charges, else a payment note. */
function totalOf(live) {
  let lastTotal = -1;
  live.forEach((u, i) => {
    if (u.amount_kind === "total" && u.amount !== null) lastTotal = i;
  });
  if (lastTotal >= 0) {
    return live
      .slice(lastTotal)
      .filter((u, i) => i === 0 || u.amount_kind === "charged")
      .reduce((sum, u) => sum + (u.amount ?? 0), 0);
  }
  const charged = live.filter((u) => u.amount_kind === "charged" && u.amount !== null);
  if (charged.length > 0) return charged.reduce((sum, u) => sum + u.amount, 0);
  const note = [...live].reverse().find((u) => u.amount_kind === "payment" && u.amount !== null);
  return note ? note.amount : 0;
}

/** @returns {import("../types.js").JobSummary} */
export function summarize(db, job, today) {
  const customer = byId(db.customers, job.customer_id);
  const vehicle = byId(db.vehicles, job.vehicle_id);
  const assignee = byId(db.users, job.assignee_id);
  const confirmer = byId(db.users, job.confirmed_by);
  const shop = byId(db.shops, job.shop_id);
  const live = updatesOf(db, job.id).filter(isLive);
  const newest = [...live].reverse();

  const withStatus = newest.find((u) => u.status);
  const status = withStatus ? withStatus.status : live.length > 0 ? "in_progress" : "new";
  const completing = status === "completed" ? withStatus : null;
  const lastWithWork = newest.find((u) => workLine(u));
  const work = lastWithWork
    ? workLine(lastWithWork)
    : shop?.kind === "solo" && newest[0]
      ? newest[0].text
      : null;
  const confirmed = Boolean(job.confirmed_at) && status === "completed";

  return {
    id: job.id,
    number: job.number,
    customer: customer?.name ?? null,
    customer_hi: customer ? (customer.name_hi ?? customer.name) : null,
    vehicle: vehicle?.label ?? null,
    vehicle_hi: vehicle ? (vehicle.label_hi ?? vehicle.label) : null,
    plate_last4: vehicle?.plate_last4 ?? null,
    status,
    total: totalOf(live),
    payment: newest.find((u) => u.payment)?.payment ?? null,
    due: job.due,
    is_repeat: job.is_repeat,
    assignee: assignee?.name ?? null,
    assignee_hi: assignee ? (assignee.name_hi ?? assignee.name) : null,
    overdue: Boolean(job.due) && job.due < today && status !== "completed",
    confirmed,
    confirmed_by: confirmed ? (confirmer?.name ?? null) : null,
    confirmed_by_hi: confirmed && confirmer ? (confirmer.name_hi ?? confirmer.name) : null,
    confirmed_at: confirmed ? job.confirmed_at : null,
    completed_at: completing ? completing.at : null,
    work,
    at: newest[0]?.at ?? job.created_at,
  };
}

/** @returns {import("../types.js").TimelineItem} */
export function timelineItem(db, update) {
  const name = (id) => byId(db.users, id)?.name ?? null;
  const nameHi = (id) => {
    const user = byId(db.users, id);
    return user ? (user.name_hi ?? user.name) : null;
  };
  const amountChange = [...db.changes]
    .reverse()
    .find((c) => c.update_id === update.id && c.field === "amount");
  return {
    id: update.id,
    kind: update.kind,
    author: name(update.author_id),
    author_hi: nameHi(update.author_id),
    at: update.at,
    transcript: update.transcript,
    text: update.text ?? { hi: update.transcript, en: update.transcript },
    diagnosis: update.diagnosis?.en ?? null,
    work_done: update.work_done?.en ?? null,
    needs: update.needs?.en ?? null,
    work: workLine(update),
    amount: update.amount,
    amount_kind: update.amount_kind,
    payment: update.payment,
    status: update.status,
    old_amount: amountChange ? Number(amountChange.old_value) : null,
    changed_by: amountChange ? amountChange.by : null,
    changed_by_hi: amountChange ? amountChange.by_hi : null,
    decision: update.decision,
    reason: update.reason,
    decided_by: name(update.decided_by),
    decided_by_hi: nameHi(update.decided_by),
    decided_at: update.decided_at,
    deleted_by: name(update.deleted_by),
    deleted_by_hi: nameHi(update.deleted_by),
    deleted_at: update.deleted_at,
  };
}

/** The live jobs of a shop, in list order: a team's open jobs by number, then the finished ones. */
export function listJobs(db, shop, today) {
  const rows = db.jobs
    .filter((j) => j.shop_id === shop.id && !j.deleted)
    .map((j) => summarize(db, j, today));
  const newestFirst = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.id - a.id);
  if (shop.kind === "solo") return rows.sort(newestFirst);
  const open = rows.filter((j) => j.status !== "completed").sort((a, b) => b.number - a.number);
  const done = rows.filter((j) => j.status === "completed").sort(newestFirst);
  return [...open, ...done];
}

/** @returns {import("../types.js").ManagerSummary} */
export function managerSummary(db, shop, today) {
  const jobs = listJobs(db, shop, today);
  const open = jobs.filter((j) => j.status !== "completed");
  const toConfirm = jobs
    .filter((j) => j.status === "completed" && !j.confirmed)
    .sort((a, b) => b.number - a.number);
  const technicians = db.users
    .filter((u) => u.shop_id === shop.id && u.role === "technician")
    .map((u) => ({
      id: u.id,
      name: u.name,
      name_hi: u.name_hi ?? u.name,
      open: open.filter((j) => j.assignee === u.name).length,
    }))
    .sort((a, b) => b.open - a.open || a.id - b.id);
  return {
    kind: "manager",
    counts: {
      open: open.length,
      overdue: jobs.filter((j) => j.overdue).length,
      waiting_parts: jobs.filter((j) => j.status === "waiting_parts").length,
      to_confirm: toConfirm.length,
    },
    to_confirm: toConfirm,
    by_technician: technicians,
  };
}

/** The last four Monday to Sunday weeks, the newest last. */
export function lastFourWeeks(today) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const monday = dayPlus(today, -((weekday + 6) % 7));
  return [3, 2, 1, 0].map((back) => {
    const from = dayPlus(monday, -7 * back);
    return { from, to: dayPlus(from, 6) };
  });
}

/**
 * Money for a solo worker (decision D3 of docs/screens-vs-api-gap.md). The three figures are
 * the work completed in the month of `month` (India time): received, pending and the count.
 * The bars are the last four Monday to Sunday weeks, which may reach into the month before.
 * `pending_jobs` is everyone who still owes, of any month: money owed does not vanish on the 1st.
 * @returns {import("../types.js").SoloSummary}
 */
export function soloSummary(db, shop, today) {
  const month = today.slice(0, 7);
  const weeks = lastFourWeeks(today);
  const dayOf = (j) => istDay(j.completed_at ?? j.at);
  const done = listJobs(db, shop, today).filter((j) => j.status === "completed");
  const inMonth = done.filter((j) => dayOf(j).slice(0, 7) === month);
  const sum = (list) => list.reduce((total, j) => total + j.total, 0);
  const owes = (j) => j.payment === "pending" && j.total > 0;
  return {
    kind: "solo",
    month,
    received: sum(inMonth.filter((j) => j.payment === "received")),
    pending: sum(inMonth.filter(owes)),
    jobs: inMonth.length,
    pending_jobs: done.filter(owes),
    weeks: weeks.map(({ from, to }) => ({
      from,
      to,
      earned: sum(
        done.filter((j) => {
          const day = dayOf(j);
          return day >= from && day <= to && j.payment !== null;
        }),
      ),
    })),
  };
}

/** The finished work of one person, newest first. */
export function workRows(db, user, today) {
  const shop = byId(db.shops, user.shop_id);
  const rows = [];
  for (const job of db.jobs) {
    if (job.shop_id !== user.shop_id || job.deleted) continue;
    const summary = summarize(db, job, today);
    if (summary.status !== "completed") continue;
    const live = updatesOf(db, job.id).filter(isLive);
    const completing = [...live].reverse().find((u) => u.status === "completed");
    if (!completing) continue;
    if (shop.kind !== "solo" && completing.author_id !== user.id) continue;
    rows.push({
      job_id: job.id,
      at: completing.at,
      customer: summary.customer,
      customer_hi: summary.customer_hi,
      vehicle: summary.vehicle,
      vehicle_hi: summary.vehicle_hi,
      work: workLine(completing) ?? summary.work,
      stamp: summary.confirmed ? "employer" : "self",
    });
  }
  return rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.job_id - a.job_id));
}
