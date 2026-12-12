// What the API returns, worked out from the stored rows: job summaries, timelines, the summaries.

import { istDay, money, monthLabel } from "@/lib/format.js";
import { dayPlus } from "./db.js";
import { today as todayLine } from "./replies.js";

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
  const total = totalOf(live);
  // `received` is a figure set by hand (the job page's Payment): it wins over the payment marks.
  const set = job.received ?? null;
  const said = newest.find((u) => u.payment)?.payment ?? null;
  const payment =
    set === null ? said : total > 0 && set >= total ? "received" : set > 0 ? "partial" : "pending";
  // As the backend's `deriveJob`: a received job is paid in full, nothing else is paid yet.
  const paid = set !== null ? Math.min(set, total) : payment === "received" ? total : 0;
  // what the work cost the worker (cost rows), and what is left of the bill after it
  const cost = live
    .filter((u) => u.amount_kind === "cost")
    .reduce((n, u) => n + (u.amount ?? 0), 0);

  return {
    id: job.id,
    number: job.number,
    customer_id: job.customer_id ?? null,
    customer: customer?.name ?? null,
    customer_hi: customer ? (customer.name_hi ?? customer.name) : null,
    vehicle: vehicle?.label ?? null,
    vehicle_hi: vehicle ? (vehicle.label_hi ?? vehicle.label) : null,
    plate_last4: vehicle?.plate_last4 ?? null,
    place: customer?.place ?? null,
    place_hi: customer ? (customer.place_hi ?? customer.place ?? null) : null,
    status,
    total,
    cost,
    profit: cost > 0 ? total - cost : null,
    payment,
    paid,
    advance: 0,
    due_amount: Math.max(total - paid, 0),
    visit_time: null,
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
    created_at: job.created_at,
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
    transcript_t: null,
    lang: update.lang ?? null,
    source: update.source ?? null,
    diagnosis_t: update.diagnosis ?? null,
    work_done_t: update.work_done ?? null,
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

/** What the home page shows: the four tile lists and the line of today. */
function tilesOf(jobs, today, team) {
  const open = jobs.filter((j) => j.status !== "completed");
  const awaiting = team
    ? jobs
        .filter((j) => j.status === "completed" && !j.confirmed)
        .sort((a, b) => b.number - a.number)
    : [];
  const waiting = jobs.filter((j) => j.status === "waiting_parts");
  const completedToday = jobs.filter(
    (j) => j.completed_at && istDay(j.completed_at) === today,
  ).length;
  return {
    tiles: {
      open,
      overdue: jobs.filter((j) => j.overdue),
      waiting_parts: waiting,
      awaiting_ok: awaiting,
    },
    today: {
      open: open.length,
      waiting_parts: waiting.length,
      completed_today: completedToday,
      line: todayLine(open.length, waiting.length, completedToday),
    },
  };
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
      done_today: jobs.filter(
        (j) => j.assignee === u.name && j.completed_at && istDay(j.completed_at) === today,
      ).length,
      ...laneOf(jobs, u.name, today),
    }))
    .sort((a, b) => b.open - a.open || a.id - b.id);
  return {
    kind: "manager",
    ...tilesOf(jobs, today, true),
    counts: {
      open: open.length,
      overdue: jobs.filter((j) => j.overdue).length,
      waiting_parts: jobs.filter((j) => j.status === "waiting_parts").length,
      to_confirm: toConfirm.length,
    },
    to_confirm: toConfirm,
    by_technician: technicians,
    profit: {
      month: today.slice(0, 7),
      amount: jobs
        .filter((j) => j.completed_at && istDay(j.completed_at).startsWith(today.slice(0, 7)))
        .reduce((sum, j) => sum + (j.total ?? 0) - (j.cost ?? 0), 0),
    },
  };
}

/** A technician's lane: the job in progress, else when the last job of today was finished. */
function laneOf(jobs, name, today) {
  const mine = jobs.filter((j) => j.assignee === name);
  const now = mine.filter((j) => j.status === "in_progress").sort((a, b) => b.id - a.id)[0];
  const last = mine
    .filter((j) => j.completed_at && istDay(j.completed_at) === today)
    .map((j) => j.completed_at)
    .sort()
    .at(-1);
  return {
    current_job: now
      ? {
          job_id: now.id,
          number: now.number,
          customer: now.customer,
          customer_hi: now.customer_hi,
          vehicle: now.vehicle,
          vehicle_hi: now.vehicle_hi,
          since: now.at ?? null,
        }
      : null,
    idle_since: now ? null : (last ?? null),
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
 * Money for a solo worker (decision D3 of docs/architecture/screens-vs-api-gap.md). The three figures are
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
    ...tilesOf(listJobs(db, shop, today), today, false),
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

// ---- A job's neighbours, earlier visits and visit number -------------------------------------------

/** The live jobs of the shop by number: the job before and the job after this one. */
export function neighborsOf(db, shop, job) {
  const numbers = db.jobs.filter((j) => j.shop_id === shop.id && !j.deleted);
  const before = numbers.filter((j) => j.number < job.number).sort((a, b) => b.number - a.number);
  const after = numbers.filter((j) => j.number > job.number).sort((a, b) => a.number - b.number);
  return { prev_id: before[0]?.id ?? null, next_id: after[0]?.id ?? null };
}

/** The vehicle's jobs before this one, newest first, at most five. */
export function earlierOf(db, shop, job, today) {
  if (job.vehicle_id === null || job.vehicle_id === undefined) return [];
  return db.jobs
    .filter(
      (j) =>
        j.shop_id === shop.id &&
        !j.deleted &&
        j.vehicle_id === job.vehicle_id &&
        j.number < job.number,
    )
    .sort((a, b) => b.number - a.number)
    .slice(0, 5)
    .map((j) => {
      const row = summarize(db, j, today);
      return {
        id: j.id,
        number: j.number,
        at: row.at,
        work: row.work?.en ?? null,
        amount: row.total,
      };
    });
}

/** The nth visit of this vehicle; null with no vehicle. */
export function visitNumberOf(db, shop, job) {
  if (job.vehicle_id === null || job.vehicle_id === undefined) return null;
  return db.jobs.filter(
    (j) =>
      j.shop_id === shop.id &&
      !j.deleted &&
      j.vehicle_id === job.vehicle_id &&
      j.number <= job.number,
  ).length;
}

// ---- Hisaab and the chat --------------------------------------------------------------------------

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const isMonth = (value) => typeof value === "string" && MONTH_RE.test(value);

/** The month `n` months after `month` ("YYYY-MM"). */
export function shiftMonth(month, n) {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The last day of a month, "YYYY-MM-DD". */
const lastDayOf = (month) => dayPlus(`${shiftMonth(month, 1)}-01`, -1);

// The work types of shared/workTypes.ts, as far as the mock needs them: the words of each type
// matched whole in the English text of a job, in list order; the first that fits wins.
const WORK_WORDS = {
  solo: [
    ["wiring", ["wiring", "taar", "wire", "fitting"]],
    ["mcb_fuse", ["mcb", "fuse", "trip", "db"]],
    ["fan", ["pankha", "pankhe", "fan", "fans", "regulator"]],
    ["appliance", ["geyser", "heater", "iron", "mixer", "cooler", "motor", "thermostat"]],
    ["switch_socket", ["switch", "switchboard", "socket", "board"]],
    ["inverter_battery", ["inverter", "battery"]],
    ["lights", ["light", "tubelight", "bulb", "led", "doorbell"]],
  ],
  team: [
    ["brakes", ["brake", "brakes", "pad", "disc", "shoes"]],
    ["clutch_gears", ["clutch", "gear"]],
    ["battery_electrical", ["battery", "self", "start", "light", "wiring"]],
    ["chain_tyres", ["chain", "sprocket", "tyre", "tire", "puncture"]],
    ["engine_oil", ["engine", "oil", "service", "serviced", "tuning", "filter"]],
    ["body", ["dent", "paint", "body", "glass"]],
  ],
};
export const WORK_LABEL = {
  wiring: "Wiring",
  mcb_fuse: "MCB and fuse",
  fan: "Fan",
  appliance: "Geyser and appliances",
  switch_socket: "Switch and socket",
  inverter_battery: "Inverter and battery",
  lights: "Lights",
  brakes: "Brakes",
  clutch_gears: "Clutch and gears",
  battery_electrical: "Battery and electrical",
  chain_tyres: "Chain and tyres",
  engine_oil: "Engine and oil",
  body: "Body",
  other: "Other work",
};

function workTypeOf(db, shop, job) {
  const row = db.jobs.find((j) => j.id === job.id);
  const text = [
    row?.complaint?.en,
    ...updatesOf(db, job.id)
      .filter(isLive)
      .flatMap((u) => [u.diagnosis?.en, u.work_done?.en, u.needs?.en]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const words = new Set(text.match(/[a-z]+/g) ?? []);
  const list = WORK_WORDS[shop.kind === "solo" ? "solo" : "team"];
  return list.find(([, keys]) => keys.some((k) => words.has(k)))?.[0] ?? "other";
}

/** Figures of one month of the shop: the jobs completed in it and the costs recorded in it. */
function monthFigures(db, shop, today, month) {
  const done = listJobs(db, shop, today).filter(
    (j) =>
      j.status === "completed" && j.completed_at && istDay(j.completed_at).slice(0, 7) === month,
  );
  const shopJobs = new Set(
    db.jobs.filter((j) => j.shop_id === shop.id && !j.deleted).map((j) => j.id),
  );
  const spent = db.updates
    .filter(
      (u) =>
        shopJobs.has(u.job_id) &&
        isLive(u) &&
        u.amount_kind === "cost" &&
        istDay(u.at).slice(0, 7) === month,
    )
    .reduce((sum, u) => sum + (u.amount ?? 0), 0);
  const earned = done.reduce((sum, j) => sum + j.total, 0);
  return { done, earned, spent, jobs: done.length };
}

/** What was billed (jobs completed) and what it cost (cost updates) on the days from..to. */
function daysFigures(db, shop, today, from, to) {
  const inside = (day) => day >= from && day <= to;
  const done = listJobs(db, shop, today).filter(
    (j) => j.status === "completed" && j.completed_at && inside(istDay(j.completed_at)),
  );
  const shopJobs = new Set(
    db.jobs.filter((j) => j.shop_id === shop.id && !j.deleted).map((j) => j.id),
  );
  const cost = db.updates
    .filter(
      (u) =>
        shopJobs.has(u.job_id) && isLive(u) && u.amount_kind === "cost" && inside(istDay(u.at)),
    )
    .reduce((sum, u) => sum + (u.amount ?? 0), 0);
  return { done, billed: done.reduce((sum, j) => sum + j.total, 0), cost, jobs: done.length };
}

/** The Insights totals over the days from..to, and each month of them. */
function totalsOf(db, shop, today, from, to) {
  const first = db.jobs
    .filter((j) => j.shop_id === shop.id && !j.deleted)
    .map((j) => istDay(j.created_at))
    .sort()[0];
  // the totals are lifetime; the months are the days from..to
  const all = daysFigures(db, shop, today, first ?? today, today);
  const months = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = shiftMonth(m, 1)) {
    const lo = `${m}-01` < from ? from : `${m}-01`;
    const hi = [lastDayOf(m), to].sort()[0];
    if (first && hi < first) continue;
    const f = daysFigures(db, shop, today, lo, hi);
    months.push({ month: m, billed: f.billed, cost: f.cost, profit: f.billed - f.cost });
  }
  const owing = listJobs(db, shop, today).filter((j) => j.payment === "pending");
  return {
    from: first ?? today,
    to: today,
    months_from: from,
    months_to: to,
    jobs: all.jobs,
    billed: all.billed,
    cost: all.cost,
    profit: all.billed - all.cost,
    pending: owing.reduce((sum, j) => sum + j.total, 0),
    pending_jobs: owing.length,
    months,
    done: all.done,
  };
}

/** The months of a shop's history that end at `month`: up to six, oldest first, none before its first job. */
function monthsEnding(db, shop, month) {
  const created = db.jobs
    .filter((j) => j.shop_id === shop.id && !j.deleted)
    .map((j) => istDay(j.created_at).slice(0, 7))
    .sort();
  const first = created[0] ?? month;
  return [5, 4, 3, 2, 1, 0].map((back) => shiftMonth(month, -back)).filter((m) => m >= first);
}

/** The shop's work grouped by type, the four biggest and then the rest as "other". */
function workTypesOf(db, shop, jobs) {
  const groups = new Map();
  for (const job of jobs) {
    const type = workTypeOf(db, shop, job);
    const group = groups.get(type) ?? { type, jobs: 0, value: 0 };
    group.jobs += 1;
    group.value += job.total;
    groups.set(type, group);
  }
  const named = [...groups.values()]
    .filter((g) => g.type !== "other")
    .sort((a, b) => b.value - a.value || b.jobs - a.jobs);
  const rest = [...named.slice(4), groups.get("other")].filter(Boolean);
  const out = named.slice(0, 4);
  if (rest.length > 0) {
    out.push({
      type: "other",
      jobs: rest.reduce((sum, g) => sum + g.jobs, 0),
      value: rest.reduce((sum, g) => sum + g.value, 0),
    });
  }
  return out;
}

/**
 * GET /api/hisaab: earned, spent, pending, the last six months, work by type and the people.
 * `month` is "YYYY-MM", already checked by the caller; pending money is today's figure.
 * @returns {import("../types.js").Hisaab}
 */
export function hisaabOf(db, shop, today, month, span) {
  const range = span ?? { from: `${shiftMonth(month, -5)}-01`, to: today };
  const totals = totalsOf(db, shop, today, range.from, range.to);
  const now = monthFigures(db, shop, today, month);
  const before = monthFigures(db, shop, today, shiftMonth(month, -1));
  const months = monthsEnding(db, shop, month);
  const owing = listJobs(db, shop, today).filter((j) => j.payment === "pending");

  let people;
  if (shop.kind === "solo") {
    const window = new Set(months);
    const byCustomer = new Map();
    for (const m of window) {
      for (const job of monthFigures(db, shop, today, m).done) {
        if (job.customer_id === null) continue;
        const row = byCustomer.get(job.customer_id) ?? {
          id: job.customer_id,
          name: job.customer ?? "",
          jobs: 0,
          value: 0,
        };
        row.jobs += 1;
        row.value += job.total;
        byCustomer.set(job.customer_id, row);
      }
    }
    people = {
      kind: "customers",
      rows: [...byCustomer.values()]
        .sort((a, b) => b.jobs - a.jobs || b.value - a.value)
        .slice(0, 3),
    };
  } else {
    const rows = db.users
      .filter((u) => u.shop_id === shop.id && u.role === "technician")
      .map((u) => {
        const mine = now.done.filter((j) => j.assignee === u.name);
        return {
          id: u.id,
          name: u.name,
          jobs: mine.length,
          value: mine.reduce((sum, j) => sum + j.total, 0),
        };
      })
      .filter((row) => row.jobs > 0)
      .sort((a, b) => b.value - a.value || a.id - b.id);
    people = { kind: "technicians", rows };
  }

  return {
    month,
    earned: {
      value: now.earned,
      jobs: now.jobs,
      average: now.jobs > 0 ? Math.round(now.earned / now.jobs) : null,
      last_month: before.earned,
    },
    spent: { value: now.spent, kept: now.earned - now.spent },
    pending: { value: owing.reduce((sum, j) => sum + j.total, 0), jobs: owing.length },
    months: months.map((m) => {
      const f = monthFigures(db, shop, today, m);
      return { month: m, earned: f.earned, spent: f.spent };
    }),
    work_types: workTypesOf(db, shop, now.done),
    people: { ...people, rows: people.rows.map((row) => ({ ...row })) },
    totals: { ...totals, done: undefined },
  };
}

const SHORT_MONTH = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * The answer to a question of the accounts chat, by the few phrases the mock knows. A line with
 * `result: null` for anything else.
 * @returns {{ reply: { hi: string, en: string }, result: import("../types.js").InsightResult | null }}
 */
export function insightOf(db, shop, today, text) {
  const said = text.toLowerCase();
  const last = shiftMonth(today.slice(0, 7), -1);
  const period = {
    from: `${last}-01`,
    to: lastDayOf(last),
    label_hi: monthLabel("hi", `${last}-01`),
    label_en: monthLabel("en", `${last}-01`),
  };
  if (/har mahine|each month/.test(said)) {
    const months = monthsEnding(db, shop, today.slice(0, 7));
    return {
      reply: { hi: "हर महीने की कमाई और खर्चा।", en: "Earned and spent, month by month." },
      result: {
        kind: "series",
        period: {
          from: `${months[0] ?? last}-01`,
          to: today,
          label_hi: "पिछले महीने",
          label_en: "Recent months",
        },
        unit: "month",
        measures: ["earned", "spent"],
        rows: months.map((m) => {
          const f = monthFigures(db, shop, today, m);
          return { label: SHORT_MONTH[Number(m.slice(5, 7)) - 1], values: [f.earned, f.spent] };
        }),
      },
    };
  }
  if (/kis kaam|which work/.test(said)) {
    const f = monthFigures(db, shop, today, last);
    return {
      reply: {
        hi: `${period.label_hi}: किस काम से कितनी कमाई।`,
        en: `${period.label_en}: earnings by type of work.`,
      },
      result: {
        kind: "table",
        period,
        measure: "earned",
        rows: workTypesOf(db, shop, f.done).map((g) => ({
          label: WORK_LABEL[g.type] ?? WORK_LABEL.other,
          jobs: g.jobs,
          value: g.value,
        })),
      },
    };
  }
  if (/kitna kamaya|earn/.test(said)) {
    const f = monthFigures(db, shop, today, last);
    return {
      reply: {
        hi: `${period.label_hi}: ${money(f.earned)} की कमाई, ${f.jobs} जॉब।`,
        en: `${period.label_en}: earned ${money(f.earned)} from ${f.jobs} ${f.jobs === 1 ? "job" : "jobs"}.`,
      },
      result: {
        kind: "figures",
        period,
        figures: [
          { measure: "earned", value: f.earned },
          { measure: "spent", value: f.spent },
          { measure: "kept", value: f.earned - f.spent },
        ],
        jobs: f.jobs,
      },
    };
  }
  return {
    reply: {
      hi: "यह जानकारी यहाँ नहीं मिल सकती। पूछिए: पिछले महीने कितना कमाया?",
      en: "That information is unavailable here. Try: how much did I earn last month?",
    },
    result: null,
  };
}

// ---- Export -----------------------------------------------------------------------------------------

const csvCell = (value) => {
  let text = value === null || value === undefined ? "" : String(value);
  // A cell a spreadsheet would read as a formula is made text, as the API does.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The CSV of these job rows: one header line and one line per job. */
export function csvOfJobs(rows) {
  const lines = [
    ["Job", "Date", "Customer", "Vehicle", "Work", "Status", "Total", "Paid", "Due", "Payment"],
  ];
  for (const j of rows) {
    lines.push([
      j.number,
      j.at.slice(0, 10),
      j.customer,
      j.vehicle,
      j.work?.en,
      j.status,
      j.total,
      j.paid,
      j.due_amount,
      j.payment,
    ]);
  }
  return `${lines.map((line) => line.map(csvCell).join(",")).join("\n")}\n`;
}

/** The table a jobs PDF prints (the same columns as the API's): title, head and one row per job. */
export function tableOfJobs(rows, today) {
  const n = (v) => (v ? String(v) : "-");
  return {
    title: `KaamKosh jobs, ${rows.length} as on ${today}`,
    head: [
      "Job",
      "Date",
      "Customer",
      "Work",
      "Status",
      "Billed",
      "My cost",
      "Profit",
      "Paid",
      "Due",
    ],
    rows: rows.map((j) => [
      String(j.number),
      j.at.slice(0, 10),
      j.customer ?? "",
      j.work?.en ?? "",
      j.status,
      n(j.total),
      n(j.cost),
      j.cost ? String(j.profit ?? j.total - j.cost) : "-",
      n(j.paid),
      n(j.due_amount),
    ]),
  };
}

/** The CSV of every job of the shop. */
export const jobsCsv = (db, shop, today) => csvOfJobs(listJobs(db, shop, today));
