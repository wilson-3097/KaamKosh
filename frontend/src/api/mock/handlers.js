// The mock API: every call of the seam, answered from the world in the browser.
// It mirrors the real backend's rules (sessions, once-only requests, roles) in the v2 shape.

import { istDay, money } from "@/lib/format.js";
import { newId } from "@/lib/ids.js";
import { apiError } from "../errors.js";
import { blankJob, blankUpdate, dayPlus } from "./db.js";
import { jobList, labelsOf } from "./jobList.js";
import { isDevanagari, key, latinName } from "./lexicon.js";
import { parse, parseAmount } from "./parser.js";
import * as R from "./replies.js";
import { commit, getDb, memory, now } from "./store.js";
import {
  earlierOf,
  hisaabOf,
  insightOf,
  isLive,
  isMonth,
  listJobs,
  managerSummary,
  neighborsOf,
  soloSummary,
  summarize,
  tableOfJobs,
  timelineItem,
  updatesOf,
  visitNumberOf,
  workLine,
  workRows,
} from "./views.js";

const MODE = { speech: "none", nlu: "rules", limited: false };
const FEATURES = [
  "new_job",
  "correct",
  "manager",
  "refresh",
  "money",
  "cost_request",
  "my_work",
  "signup",
  "hisaab",
  "chat",
];
// A technician has no accounts and no chat, as on the real server.
const TECHNICIAN_FEATURES = FEATURES.filter((f) => f !== "hisaab" && f !== "chat");
const CHAT_KEPT = 50;
const MAX_TEXT = 300;
const LOGIN_TRIES = 5;
const LOGIN_WINDOW_MS = 60 * 1000;
const RECENT_MS = 120 * 1000;
const NAHI_UNDO_MS = 30 * 1000;
const SCREENS = new Set(["jobs", "job", "home", "summary", "mywork", "community"]);
const SOURCES = new Set(["typed", "choice", "voice", "device_speech"]);
const REASONS = new Set(["customer_refused", "wrong_amount", "not_needed"]);
const EDIT_FIELDS = new Set([
  "customer",
  "vehicle",
  "complaint",
  "amount",
  "finding",
  "work_done",
  "parts_cost",
  "payment",
  "received",
]);
const SPEECH_LANGS = new Set(["hi", "en", "kn", "bn", "ta"]);
const HINT_SCREENS = new Set(["first_run", "jobs", "job", "hisaab", "ask"]);
const HOLD_MS = 5000;
const HELD_GIVE_UP_MS = 120 * 1000;
const MAX_AUDIO_BYTES = 800000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const PUBLIC = new Set(["health", "login", "loginOtp", "passport", "signup", "signupVerify"]);
const ONCE = new Set([
  "say",
  "undo",
  "editJob",
  "confirmAll",
  "confirmJob",
  "markPaid",
  "decide",
  "ask",
  "editContact",
  "removeJob",
  "removeJobs",
  "assignJob",
  "editCost",
  "removeCost",
]);

// ---- Small helpers -----------------------------------------------------------------------------

const byId = (list, id) => list.find((x) => x.id === id) ?? null;

function respond(intent, transcript, reply, card, froms = {}) {
  const response = {
    mode: MODE,
    transcript,
    intent,
    reply,
    card,
    ms: { stt: 0, nlu: 4, total: 4 },
  };
  const receipt = R.receiptOf(response, froms);
  return receipt ? { ...response, receipt } : response;
}
const errorCard = (doubt = false) => ({ kind: "error", retry: false, doubt });
const fail = (intent, transcript, reply, doubt = false) =>
  respond(intent, transcript, reply, errorCard(doubt));

function meOf(db, user) {
  const shop = byId(db.shops, user.shop_id);
  return {
    user: {
      id: user.id,
      name: user.name,
      name_hi: user.name_hi ?? user.name,
      role: user.role,
      shop_name: shop.name,
    },
    shop: {
      id: shop.id,
      name: shop.name,
      kind: shop.kind,
      ...(shop.kind === "team" ? { team_code: shop.team_code } : {}),
    },
    mode: MODE,
    features: user.role === "technician" ? TECHNICIAN_FEATURES : FEATURES,
  };
}

/** Ten digits, or null: spaces and hyphens dropped, one +91 or one leading 0 stripped. */
export function normalizeMobile(value) {
  let digits = String(value ?? "").replace(/[\s-]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^\d{10}$/.test(digits) ? digits : null;
}

function openSession(db, user) {
  const token = `${newId()}${newId()}`.replace(/-/g, "");
  db.sessions[token] = { user_id: user.id, last: null, recent: null };
  return { ...meOf(db, user), token };
}

function jobId(value) {
  const text = String(value ?? "");
  if (!/^\d+$/.test(text)) throw apiError("bad_request");
  return Number(text);
}

/** A live job of the caller's shop, or a 404. */
function liveJob(ctx, id) {
  const job = ctx.db.jobs.find((j) => j.id === id && j.shop_id === ctx.shop.id && !j.deleted);
  if (!job) throw apiError("not_found");
  return job;
}

const view = (ctx, job) => summarize(ctx.db, job, ctx.today);
const isManager = (ctx) => ctx.user.role === "manager";

function logChange(ctx, job, update, field, oldValue, newValue) {
  ctx.db.seq.change += 1;
  const row = {
    id: ctx.db.seq.change,
    job_id: job.id,
    update_id: update ? update.id : null,
    field,
    old_value: oldValue === null || oldValue === undefined ? null : String(oldValue),
    new_value: newValue === null || newValue === undefined ? null : String(newValue),
    by: ctx.user.name,
    by_hi: ctx.user.name_hi ?? ctx.user.name,
    at: ctx.nowIso,
  };
  ctx.db.changes.push(row);
  return row;
}

function remember(ctx, last, job) {
  // The marks say what existed when this was saved: undo refuses once the job has more.
  const mark = { update: ctx.db.seq.update, change: ctx.db.seq.change };
  ctx.session.last = { ...last, at: ctx.now.getTime(), mark };
  if (job) ctx.session.recent = { job_id: job.id, at: ctx.now.getTime() };
}

function world(ctx) {
  const { db, shop } = ctx;
  return {
    kind: shop.kind,
    customers: db.customers.filter((c) => c.shop_id === shop.id),
    vehicles: db.vehicles.filter((v) => v.shop_id === shop.id),
    members: db.users.filter((u) => u.shop_id === shop.id),
  };
}

/** Jobs that can still take an update: not finished, or finished and not yet confirmed. */
function openJobs(ctx, test) {
  return ctx.db.jobs
    .filter((j) => j.shop_id === ctx.shop.id && !j.deleted && test(j))
    .map((j) => ({ job: j, summary: view(ctx, j) }))
    .filter(({ summary }) => summary.status !== "completed" || !summary.confirmed)
    .sort((a, b) => b.job.number - a.job.number);
}

const jobTitle = (s) =>
  [s.number, s.customer ?? "?", [s.vehicle, s.plate_last4].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(" · ");
const jobSubtitle = (s) => [R.STATUS_WORD.en[s.status], s.assignee].filter(Boolean).join(" · ");

function jobChoice(summary, text) {
  return {
    title: jobTitle(summary),
    subtitle: jobSubtitle(summary),
    text,
    job_id: summary.id,
    job: summary,
  };
}

function jobRow(summary) {
  return {
    title: jobTitle(summary),
    subtitle: jobSubtitle(summary),
    amount: summary.total || null,
    payment: summary.payment,
    job_id: summary.id,
    job: summary,
    at: summary.at,
    status: summary.status,
    text: summary.work,
  };
}

function findOrMakeCustomer(ctx, p) {
  if (p.customer) return { customer: p.customer, made: false };
  if (!p.customerSaid) return { customer: null, made: false };
  ctx.db.seq.customer += 1;
  const customer = {
    id: ctx.db.seq.customer,
    shop_id: ctx.shop.id,
    name: p.customerSaid.name ?? p.customerSaid.name_hi,
    name_hi: p.customerSaid.name_hi,
    place: null,
    place_hi: null,
  };
  ctx.db.customers.push(customer);
  return { customer, made: true };
}

function findOrMakeVehicle(ctx, p, customer) {
  if (p.vehicle) return { vehicle: p.vehicle, made: false };
  if (!p.vehicleSaid) return { vehicle: null, made: false };
  ctx.db.seq.vehicle += 1;
  const vehicle = {
    id: ctx.db.seq.vehicle,
    shop_id: ctx.shop.id,
    customer_id: customer?.id ?? null,
    label: p.vehicleSaid.label ?? p.vehicleSaid.label_hi,
    label_hi: p.vehicleSaid.label_hi,
    plate_last4: p.plate ?? null,
  };
  ctx.db.vehicles.push(vehicle);
  return { vehicle, made: true };
}

function makeJob(ctx, fields) {
  ctx.db.seq.job += 1;
  const job = {
    ...blankJob(),
    id: ctx.db.seq.job,
    shop_id: ctx.shop.id,
    number: ctx.shop.next_number,
    created_at: ctx.nowIso,
    created_by: ctx.user.id,
    ...fields,
  };
  ctx.shop.next_number += 1;
  ctx.db.jobs.push(job);
  return job;
}

/** As the backend: an amount said with a payment and no work is money received, not a new charge. */
const isPaymentNote = (p) => Boolean(p.payment) && !p.diagnosis && !p.work_done && !p.needs;

function makeUpdate(ctx, job, p, said, extra = {}) {
  ctx.db.seq.update += 1;
  const update = {
    ...blankUpdate(),
    id: ctx.db.seq.update,
    job_id: job.id,
    author_id: ctx.user.id,
    at: ctx.nowIso,
    transcript: said,
    text: p.text,
    diagnosis: p.diagnosis,
    work_done: p.work_done,
    needs: p.needs,
    amount: p.amount,
    amount_kind: p.amount === null ? null : isPaymentNote(p) ? "payment" : p.amountKind,
    payment: p.payment,
    status: p.status,
    kind: p.costRequest ? "cost_request" : "update",
    ...extra,
  };
  ctx.db.updates.push(update);
  return update;
}

const hasContent = (p) =>
  Boolean(p.diagnosis || p.work_done || p.needs || p.payment || p.status) || p.amount !== null;

function saidChanges(update) {
  const changes = [];
  for (const field of ["diagnosis", "work_done", "needs"]) {
    if (update[field]) changes.push({ field, value: update[field].en });
  }
  for (const field of ["amount", "amount_kind", "payment", "status"]) {
    if (update[field] !== null) changes.push({ field, value: update[field] });
  }
  return changes;
}

function noteOf(p) {
  if (p.amountUnclear) return R.amountUnclear();
  if (p.twoAmounts) return R.twoAmounts(p.amount);
  return null;
}

function savedCard(ctx, job, fields) {
  return {
    kind: "saved",
    title: R.TITLE.saved,
    is_new: false,
    job: view(ctx, job),
    line: null,
    note: null,
    amount: null,
    amount_kind: null,
    payment: null,
    status: null,
    old_amount: null,
    changes: [],
    can_undo: true,
    ...fields,
  };
}

/** The reply and the card of an update that was just saved. */
function savedUpdate(ctx, intent, said, job, update, p, { isNew = false, readStatus = true } = {}) {
  const summary = view(ctx, job);
  const note = noteOf(p);
  const fields = [
    update.diagnosis ? "finding" : null,
    update.work_done ? "work done" : null,
    update.needs ? "need" : null,
  ].filter(Boolean);
  const reply = R.saved({
    team: ctx.shop.kind === "team",
    job: summary,
    what: workLine(update),
    fields,
    amount: update.amount,
    kind: update.amount_kind,
    payment: update.payment,
    status: readStatus ? update.status : null,
  });
  return respond(
    intent,
    said,
    R.withNote(reply, note),
    savedCard(ctx, job, {
      title: isNew && ctx.shop.kind === "team" ? R.TITLE.newJob : R.TITLE.saved,
      is_new: isNew,
      line: workLine(update) ?? (isNew ? job.complaint : null),
      note,
      amount: update.amount,
      amount_kind: update.amount_kind,
      payment: update.payment,
      status: update.status,
      changes: saidChanges(update),
    }),
  );
}

// ---- Sessions ----------------------------------------------------------------------------------

function health() {
  return { mode: MODE, version: "mock", features: FEATURES };
}

function login(ctx, body) {
  if (typeof body?.mobile !== "string" || typeof body?.otp !== "string") {
    throw apiError("bad_request");
  }
  const mobile = normalizeMobile(body.mobile);
  const tryKey = mobile ?? body.mobile.slice(0, 32);
  const nowMs = ctx.now.getTime();
  let tries = memory.tries.get(tryKey);
  if (tries && nowMs - tries.start >= LOGIN_WINDOW_MS) {
    memory.tries.delete(tryKey);
    tries = undefined;
  }
  if (tries && tries.count >= LOGIN_TRIES) {
    const retryAfter = Math.max(1, Math.ceil((LOGIN_WINDOW_MS - (nowMs - tries.start)) / 1000));
    throw apiError("slow_down", { retryAfter });
  }
  const user = mobile
    ? ctx.db.users.find((u) => u.mobile === mobile && u.otp === body.otp.trim())
    : null;
  if (!user) {
    memory.tries.set(tryKey, { start: tries?.start ?? nowMs, count: (tries?.count ?? 0) + 1 });
    throw apiError("bad_login");
  }
  return openSession(ctx.db, user);
}

// A new number typed on the login screen: a solo shop of one with a pretend OTP kept on the account.
function signupAccount(ctx, mobile) {
  const { db } = ctx;
  const otp = String(100000 + Math.floor(Math.random() * 900000));
  db.seq.shop += 1;
  db.shops.push({
    id: db.seq.shop,
    name: "New user",
    kind: "solo",
    team_code: null,
    next_number: 1,
  });
  db.seq.user += 1;
  db.users.push({
    id: db.seq.user,
    name: "New user",
    name_hi: null,
    role: "solo",
    shop_id: db.seq.shop,
    mobile,
    otp,
    trade: null,
    passport_token: `kk${db.seq.user}${newId().replace(/-/g, "").slice(0, 12)}`,
  });
  return otp;
}

function loginOtp(ctx, body) {
  const mobile = normalizeMobile(body?.mobile);
  if (!mobile) throw apiError("bad_request");
  const user = ctx.db.users.find((u) => u.mobile === mobile);
  if (user) return { otp: user.otp, name: user.name, role: user.role };
  return { otp: signupAccount(ctx, mobile), name: "New user", role: "solo", created: true };
}

const me = (ctx) => meOf(ctx.db, ctx.user);

function logout(ctx) {
  delete ctx.db.sessions[ctx.token];
  return null;
}

function signup(ctx, body) {
  const mobile = normalizeMobile(body?.mobile);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!mobile || !name || [...name].length > 40) throw apiError("bad_request");
  // The real API's own codes for these two refusals: a taken number, an unknown team code.
  if (ctx.db.users.some((u) => u.mobile === mobile)) throw apiError("mobile_taken");
  const otp = String(100000 + Math.floor(Math.random() * 900000));
  ctx.db.signups[mobile] = { name, otp };
  return { otp };
}

function teamCode(db) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    let code = "";
    for (let i = 0; i < 6; i += 1) code += letters[Math.floor(Math.random() * letters.length)];
    if (!db.shops.some((s) => s.team_code === code)) return code;
  }
}

function signupVerify(ctx, body) {
  const { db } = ctx;
  const mobile = normalizeMobile(body?.mobile);
  if (!mobile || typeof body?.otp !== "string" || !["solo", "team"].includes(body?.kind)) {
    throw apiError("bad_request");
  }
  const pending = db.signups[mobile];
  if (!pending || pending.otp !== body.otp.trim()) throw apiError("bad_login");
  const code = typeof body.team_code === "string" ? body.team_code.trim().toUpperCase() : "";

  let shop;
  let role;
  if (body.kind === "team" && code) {
    shop = db.shops.find((s) => s.kind === "team" && s.team_code === code);
    if (!shop) throw apiError("bad_team_code");
    role = "technician";
  } else {
    db.seq.shop += 1;
    shop = {
      id: db.seq.shop,
      name:
        typeof body.shop_name === "string" && body.shop_name.trim()
          ? body.shop_name.trim().slice(0, 60)
          : pending.name,
      kind: body.kind,
      team_code: body.kind === "team" ? teamCode(db) : null,
      next_number: 1,
    };
    db.shops.push(shop);
    role = body.kind === "team" ? "manager" : "solo";
  }
  db.seq.user += 1;
  const user = {
    id: db.seq.user,
    name: pending.name,
    name_hi: isDevanagari(pending.name) ? pending.name : null,
    role,
    shop_id: shop.id,
    mobile,
    otp: pending.otp,
    trade: null,
    passport_token: `kk${db.seq.user}${newId().replace(/-/g, "").slice(0, 12)}`,
  };
  db.users.push(user);
  delete db.signups[mobile];
  return openSession(db, user);
}

// ---- Reading -----------------------------------------------------------------------------------

const jobs = (ctx, filters) =>
  jobList(ctx.db, ctx.shop, { today: ctx.today, now: ctx.now, userName: ctx.user.name }, filters);

function job(ctx, id) {
  const row = liveJob(ctx, jobId(id));
  const customer = byId(ctx.db.customers, row.customer_id);
  const summary = view(ctx, row);
  return {
    job: {
      ...summary,
      labels: labelsOf(summary, ctx.now),
      complaint: row.complaint?.en ?? null,
      complaint_t: row.complaint,
      place: customer?.place ?? null,
      place_hi: customer ? (customer.place_hi ?? customer.place) : null,
      visit_number: visitNumberOf(ctx.db, ctx.shop, row),
    },
    neighbors: neighborsOf(ctx.db, ctx.shop, row),
    timeline: updatesOf(ctx.db, row.id)
      .reverse()
      .map((u) => timelineItem(ctx.db, u)),
    changes: ctx.db.changes
      .filter((c) => c.job_id === row.id)
      .sort((a, b) => b.id - a.id)
      .map(({ job_id: _job, ...rest }) => rest),
    items: [],
    cost_items: updatesOf(ctx.db, row.id)
      .filter((u) => isLive(u) && u.cost_desc)
      .map((u) => ({ id: u.id, description: u.cost_desc, amount: u.amount })),
    breakdown: [],
    earlier: earlierOf(ctx.db, ctx.shop, row, ctx.today),
  };
}

function summary(ctx) {
  return ctx.shop.kind === "solo"
    ? soloSummary(ctx.db, ctx.shop, ctx.today)
    : managerSummary(ctx.db, ctx.shop, ctx.today);
}

/** GET /api/home/day, from the jobs the mock holds (the mock keeps no per-update feed: it reads job events). */
function homeDay(ctx) {
  if (ctx.user.role === "technician") throw apiError("not_allowed");
  const jobs = listJobs(ctx.db, ctx.shop, ctx.today);
  const tomorrow = dayPlus(ctx.today, 1);
  const event = (kind, at, j) => ({
    key: `j${j.id}:${kind}`,
    kind,
    at,
    job_id: j.id,
    number: j.number,
    customer: j.customer,
    customer_hi: j.customer_hi,
    vehicle: j.vehicle,
    vehicle_hi: j.vehicle_hi,
    by: null,
    by_hi: null,
    text: j.work ?? null,
    amount: null,
    decision: null,
    reason: null,
  });
  const feed = jobs
    .flatMap((j) => [
      ...(istDay(j.created_at) === ctx.today ? [event("job_new", j.created_at, j)] : []),
      ...(j.completed_at && istDay(j.completed_at) === ctx.today
        ? [event("done", j.completed_at, j)]
        : []),
    ])
    .sort((a, b) => a.at.localeCompare(b.at));
  const owing = jobs
    .filter((j) => j.payment === "pending" || j.payment === "partial")
    .sort((a, b) => a.id - b.id);
  const byCustomer = new Map();
  for (const j of owing) {
    const k = j.customer_id ?? `j${j.id}`;
    const row = byCustomer.get(k) ?? {
      customer_id: j.customer_id,
      customer: j.customer,
      customer_hi: j.customer_hi,
      total: 0,
      jobs: 0,
      job_id: j.id,
      oldest_days: 0,
    };
    row.total += j.due_amount ?? j.total;
    row.jobs += 1;
    row.job_id = j.id;
    row.oldest_days = Math.max(
      row.oldest_days,
      Math.round(
        (Date.parse(ctx.today) - Date.parse(istDay(j.completed_at ?? j.created_at))) / 864e5,
      ),
    );
    byCustomer.set(k, row);
  }
  return {
    day: ctx.today,
    totals: {
      jobs_done: feed.filter((f) => f.kind === "done").length,
      jobs_new: feed.filter((f) => f.kind === "job_new").length,
      updates: feed.length,
      money_in: 0,
      money_out: 0,
    },
    feed,
    owed: [...byCustomer.values()].sort((a, b) => b.oldest_days - a.oldest_days),
    no_bill: jobs.filter((j) => j.status === "completed" && !(j.total > 0)).slice(0, 20),
    upcoming: jobs
      .filter((j) => j.status !== "completed" && (j.due === ctx.today || j.due === tomorrow))
      .slice(0, 20),
  };
}

/** GET /api/me/home, from the technician's jobs the mock holds (no money field is read). */
function meHome(ctx) {
  if (ctx.user.role !== "technician") throw apiError("not_allowed");
  const mine = listJobs(ctx.db, ctx.shop, ctx.today).filter((j) => j.assignee === ctx.user.name);
  const done = (j) => j.completed_at && istDay(j.completed_at) === ctx.today;
  const shown = mine.filter((j) => j.status !== "completed" || done(j));
  const row = (j) => ({
    job_id: j.id,
    number: j.number,
    status: j.status,
    customer: j.customer,
    customer_hi: j.customer_hi,
    vehicle: j.vehicle,
    vehicle_hi: j.vehicle_hi,
    plate_last4: j.plate_last4,
    place: j.place,
    place_hi: j.place_hi,
    address: null,
    complaint: j.work ?? null,
    last_update: null,
    due: j.due,
    visit_time: j.visit_time,
    started_at: null,
    minutes_spent: null,
    completed_at: j.completed_at,
    awaiting_ok: j.status === "completed" && !j.confirmed,
    needs_update: j.status === "in_progress",
  });
  const jobs = shown.map(row);
  const current = jobs.find((j) => j.status === "in_progress") ?? null;
  const week = [6, 5, 4, 3, 2, 1, 0].map((back) => {
    const day = dayPlus(ctx.today, -back);
    return {
      day,
      done: mine.filter((j) => j.completed_at && istDay(j.completed_at) === day).length,
    };
  });
  return {
    day: ctx.today,
    jobs,
    current,
    next: jobs.find((j) => j.status === "new") ?? null,
    counts: {
      today: jobs.length,
      done_today: jobs.filter((j) => j.completed_at).length,
      done_week: week.reduce((n, d) => n + d.done, 0),
      needs_update: jobs.filter((j) => j.needs_update).length,
      requests_open: 0,
    },
    week,
  };
}

/** GET /api/me/requests: the mock keeps no cost requests per technician, so the list is empty. */
function meRequests(ctx) {
  if (ctx.user.role !== "technician") throw apiError("not_allowed");
  return { requests: [] };
}

function myWork(ctx) {
  const rows = workRows(ctx.db, ctx.user, ctx.today);
  return {
    count: rows.length,
    counts: {
      employer: rows.filter((row) => row.stamp === "employer").length,
      self: rows.filter((row) => row.stamp !== "employer").length,
      since: rows.at(-1)?.at ?? null,
    },
    rows,
    passport_url: `/p/${ctx.user.passport_token}`,
    passport_token: ctx.user.passport_token,
  };
}

function passport(ctx, token) {
  const user = ctx.db.users.find((u) => u.passport_token === String(token ?? ""));
  if (!user) throw apiError("not_found");
  const rows = workRows(ctx.db, user, ctx.today).map(({ at, work, stamp }) => ({
    at,
    work,
    stamp,
  }));
  return {
    name: user.name,
    name_hi: user.name_hi ?? user.name,
    trade: user.trade ?? null,
    count: rows.length,
    rows,
  };
}

// ---- Saying ------------------------------------------------------------------------------------

/** A solo worker: every work sentence is a new, finished job. */
function soloSave(ctx, p, said, intent = "update_job") {
  if (!hasContent(p)) return fail("unknown", said, R.notUnderstood());
  const { customer, made } = findOrMakeCustomer(ctx, p);
  const row = makeJob(ctx, { customer_id: customer?.id ?? null });
  const payment = p.payment ?? (p.amount !== null ? "pending" : null);
  const update = makeUpdate(ctx, row, { ...p, payment, costRequest: false }, said, {
    status: "completed",
    creates_job: true,
  });
  remember(
    ctx,
    {
      type: "update",
      update_id: update.id,
      job_id: row.id,
      made_customer: made ? customer.id : null,
    },
    row,
  );
  return savedUpdate(ctx, intent, said, row, update, p, { isNew: true, readStatus: false });
}

/** Mark a finished job paid: the pending payment of its last update becomes received. */
function payJob(ctx, row, transcript) {
  const summaryNow = view(ctx, row);
  const update = updatesOf(ctx.db, row.id)
    .filter(isLive)
    .reverse()
    .find((u) => u.payment === "pending");
  if (summaryNow.payment !== "pending" || !update) {
    return fail("mark_paid", transcript, R.nothingToChange(), true);
  }
  update.payment = "received";
  const change = logChange(ctx, row, update, "payment", "pending", "received");
  remember(
    ctx,
    {
      type: "correct",
      job_id: row.id,
      update_id: update.id,
      field: "payment",
      old: "pending",
      change_id: change.id,
    },
    row,
  );
  const after = view(ctx, row);
  return respond(
    "mark_paid",
    transcript,
    R.paid(after, after.total),
    savedCard(ctx, row, {
      line: after.work,
      amount: after.total,
      amount_kind: "charged",
      payment: "received",
      changes: [{ field: "payment", value: "received" }],
    }),
  );
}

/** Make a new job card (team). With work in the sentence, the first update is saved with it. */
function createJob(ctx, p, said, intent) {
  const { customer, made: madeCustomer } = findOrMakeCustomer(ctx, p);
  let owner = customer;
  if (!owner && p.vehicle) owner = byId(ctx.db.customers, p.vehicle.customer_id);
  const { vehicle, made: madeVehicle } = findOrMakeVehicle(ctx, p, owner);
  if (!owner && !vehicle) return fail("new_job", said, R.sayCustomerOrVehicle(), true);

  const hadBefore = ctx.db.jobs.some(
    (j) => j.shop_id === ctx.shop.id && !j.deleted && vehicle && j.vehicle_id === vehicle.id,
  );
  const withUpdate =
    intent !== "new_job" && (p.work_done || p.needs || p.amount !== null || p.status);
  const row = makeJob(ctx, {
    customer_id: owner?.id ?? null,
    vehicle_id: vehicle?.id ?? null,
    assignee_id: p.assignee?.id ?? (ctx.user.role === "technician" ? ctx.user.id : null),
    complaint: withUpdate ? (p.diagnosis ?? null) : p.said,
    due: p.due === null ? null : dayPlus(ctx.today, p.due),
    is_repeat: hadBefore,
  });
  const last = {
    type: "new_job",
    job_id: row.id,
    made_customer: madeCustomer ? owner.id : null,
    made_vehicle: madeVehicle ? vehicle.id : null,
  };
  if (withUpdate) {
    const update = makeUpdate(ctx, row, { ...p, diagnosis: null }, said, { creates_job: true });
    remember(ctx, last, row);
    return savedUpdate(ctx, "new_job", said, row, update, p, { isNew: true });
  }
  remember(ctx, last, row);
  const summaryNow = view(ctx, row);
  const changes = [];
  if (row.complaint) changes.push({ field: "complaint", value: row.complaint.en });
  if (summaryNow.assignee) changes.push({ field: "assignee", value: summaryNow.assignee });
  if (row.due) changes.push({ field: "due", value: row.due });
  return respond(
    "new_job",
    said,
    R.newJob(summaryNow),
    savedCard(ctx, row, {
      title: R.TITLE.newJob,
      is_new: true,
      line: row.complaint,
      status: "new",
      changes,
    }),
  );
}

/** Save an update on a known job of a team. */
function applyUpdate(ctx, row, p, said) {
  if (!hasContent(p)) return fail("unknown", said, R.notUnderstood());
  const before = view(ctx, row);
  const paymentNote = p.payment && !p.diagnosis && !p.work_done && !p.needs && !p.status;
  if (before.confirmed && !isManager(ctx) && !paymentNote) {
    return fail("update_job", said, R.closed(), true);
  }
  const update = makeUpdate(ctx, row, p, said);
  remember(ctx, { type: "update", update_id: update.id, job_id: row.id }, row);
  return savedUpdate(ctx, "update_job", said, row, update, p);
}

function namesOf(ctx, p) {
  const customer = p.customer ?? (p.vehicle ? byId(ctx.db.customers, p.vehicle.customer_id) : null);
  return {
    customer: customer?.name ?? p.customerSaid?.name ?? p.customerSaid?.name_hi ?? null,
    customer_hi:
      customer?.name_hi ??
      customer?.name ??
      p.customerSaid?.name_hi ??
      p.customerSaid?.name ??
      null,
    vehicle: p.vehicle?.label ?? p.vehicleSaid?.label ?? p.vehicleSaid?.label_hi ?? null,
    vehicle_hi:
      p.vehicle?.label_hi ??
      p.vehicle?.label ??
      p.vehicleSaid?.label_hi ??
      p.vehicleSaid?.label ??
      null,
  };
}

const makeNewQuestion = (intent, said, names) =>
  respond(intent, said, R.noOpenFor(names), {
    kind: "question",
    form: "yes_no",
    choices: [
      {
        title: "New job",
        title_t: { hi: "नया जॉब", en: "New job" },
        subtitle: [names.customer, names.vehicle].filter(Boolean).join(" · "),
        text: said,
        create: true,
      },
    ],
  });

const whichJobQuestion = (intent, said, found) =>
  respond(intent, said, R.whichJob(), {
    kind: "question",
    form: "jobs",
    choices: found.slice(0, 3).map(({ summary: s }) => jobChoice(s, said)),
  });

/** Find the job a team sentence is about. Returns `{ job }` or `{ response }`. */
function findTeamJob(ctx, p, said, pageJob, intent) {
  if (p.jobNumber !== null) {
    const row = ctx.db.jobs.find(
      (j) => j.shop_id === ctx.shop.id && !j.deleted && j.number === p.jobNumber,
    );
    return row ? { job: row } : { response: fail(intent, said, R.noOpenByName(), true) };
  }
  const named = p.customer || p.vehicle || p.customerSaid || p.vehicleSaid;
  if (!named) {
    if (pageJob) return { job: pageJob };
    const recent = ctx.session.recent;
    if (recent && ctx.now.getTime() - recent.at < RECENT_MS) {
      const row = ctx.db.jobs.find((j) => j.id === recent.job_id && !j.deleted);
      if (row) return { job: row };
    }
    return { response: fail(intent, said, R.whichJobDoubt(), true) };
  }
  if (pageJob) {
    const sameVehicle = !p.vehicle || p.vehicle.id === pageJob.vehicle_id;
    const sameCustomer = !p.customer || p.customer.id === pageJob.customer_id;
    if (sameVehicle && sameCustomer && !p.customerSaid && !p.vehicleSaid) return { job: pageJob };
  }
  if (p.vehicle) {
    const found = openJobs(ctx, (j) => j.vehicle_id === p.vehicle.id);
    if (found.length === 1) return { job: found[0].job };
    if (found.length > 1) return { response: whichJobQuestion(intent, said, found) };
    return { response: makeNewQuestion(intent, said, namesOf(ctx, p)) };
  }
  if (p.vehicleSaid) return { response: makeNewQuestion(intent, said, namesOf(ctx, p)) };
  if (p.customer) {
    const found = openJobs(ctx, (j) => j.customer_id === p.customer.id);
    if (found.length === 1) return { job: found[0].job };
    if (found.length > 1) return { response: whichJobQuestion(intent, said, found) };
  }
  return { response: fail(intent, said, R.noOpenByName(), true) };
}

function newJobIntent(ctx, p, said, create) {
  if (!p.customer && !p.vehicle && !p.customerSaid && !p.vehicleSaid) {
    return fail("new_job", said, R.sayCustomerOrVehicle(), true);
  }
  if (!create && p.vehicle) {
    const found = openJobs(ctx, (j) => j.vehicle_id === p.vehicle.id).filter(
      ({ summary: s }) => s.status !== "completed",
    );
    if (found.length > 0) {
      return respond("new_job", said, R.alreadyOpen(namesOf(ctx, p)), {
        kind: "question",
        form: "yes_no",
        choices: [jobChoice(found[0].summary, said)],
      });
    }
  }
  return createJob(ctx, p, said, "new_job");
}

/** "Nahi, amount barah sau hai": change the amount or the status of the last update. */
function correct(ctx, p, said, pageJob) {
  let row = null;
  if (p.customer || p.vehicle || p.jobNumber !== null) {
    const found = findTeamJob(ctx, p, said, pageJob, "correct");
    // A job that was named but not found is asked about, never swapped for the last one.
    if (found.response) return found.response;
    row = found.job;
  }
  row = row ?? pageJob;
  if (!row && ctx.session.last?.job_id) {
    row = ctx.db.jobs.find((j) => j.id === ctx.session.last.job_id && !j.deleted) ?? null;
  }
  if (!row && ctx.session.recent) {
    row = ctx.db.jobs.find((j) => j.id === ctx.session.recent.job_id && !j.deleted) ?? null;
  }
  if (!row) return fail("correct", said, R.nothingToChange(), true);
  const field = p.amount !== null ? "amount" : "status";
  return changeUpdateField(ctx, row, field, field === "amount" ? p.amount : p.status, said);
}

function changeUpdateField(ctx, row, field, value, transcript) {
  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("correct", transcript, R.closed(), true);
  const live = updatesOf(ctx.db, row.id).filter(isLive).reverse();
  const having = live.filter((u) => u[field] !== null);
  const mine =
    ctx.shop.kind === "solo" || isManager(ctx)
      ? having
      : having.filter((u) => u.author_id === ctx.user.id);
  if (having.length === 0) return fail("correct", transcript, R.nothingToChange(), true);
  if (mine.length === 0) return fail("correct", transcript, R.managerOnly(), true);
  const update = mine[0];
  const old = update[field];
  if (old === value) return fail("correct", transcript, R.nothingToChange(), true);
  update[field] = value;
  const change = logChange(ctx, row, update, field, old, value);
  remember(
    ctx,
    { type: "correct", job_id: row.id, update_id: update.id, field, old, change_id: change.id },
    row,
  );
  const after = view(ctx, row);
  return respond(
    "correct",
    transcript,
    R.changed(before, field, old, value),
    savedCard(ctx, row, {
      line: workLine(update) ?? after.work,
      amount: update.amount,
      amount_kind: update.amount_kind,
      payment: update.payment,
      status: after.status,
      old_amount: field === "amount" ? old : null,
      changes: [{ field, value: String(value) }],
    }),
  );
}

function historyRows(ctx, test) {
  const ids = new Set(
    ctx.db.jobs.filter((j) => j.shop_id === ctx.shop.id && !j.deleted && test(j)).map((j) => j.id),
  );
  return ctx.db.updates
    .filter((u) => ids.has(u.job_id) && isLive(u))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.id - a.id))
    .map((u) => {
      const item = timelineItem(ctx.db, u);
      const text = item.work ?? item.text;
      const date = new Date(new Date(u.at).getTime() + 5.5 * 3600 * 1000);
      const month = MONTHS[date.getUTCMonth()];
      return {
        title: text.en,
        subtitle: `${item.author} · ${date.getUTCDate()} ${month}`,
        amount: u.amount,
        payment: u.payment,
        job_id: u.job_id,
        at: u.at,
        author: item.author,
        author_hi: item.author_hi,
        amount_kind: u.amount_kind,
        status: u.status,
        text,
      };
    });
}

function askHistory(ctx, p, said, pageJob) {
  const team = ctx.shop.kind === "team";
  let customer = p.customer;
  let vehicle = p.vehicle;
  if (!customer && !vehicle) {
    if (p.customerSaid || p.vehicleSaid) return fail("ask_history", said, R.noWorkFound(), true);
    if (!pageJob) return fail("ask_history", said, R.whose(), true);
    customer = byId(ctx.db.customers, pageJob.customer_id);
    vehicle = byId(ctx.db.vehicles, pageJob.vehicle_id);
  }
  if (team && !vehicle && customer) {
    const found = openJobs(ctx, (j) => j.customer_id === customer.id);
    if (found.length > 1) {
      const m = R.matches(found.length);
      return respond("ask_history", said, m.reply, {
        kind: "answer",
        about: {
          kind: "matches",
          customer: customer.name,
          customer_hi: customer.name_hi ?? customer.name,
          vehicle: null,
          vehicle_hi: null,
          place: null,
          place_hi: null,
          count: found.length,
          total: null,
        },
        title: m.title,
        line: m.line,
        list: found.map(({ summary: s }) => jobRow(s)),
      });
    }
    const owned = ctx.db.vehicles.filter((v) => v.customer_id === customer.id);
    if (owned.length === 1) vehicle = owned[0];
  }
  if (vehicle && !customer) customer = byId(ctx.db.customers, vehicle.customer_id);
  const rows = historyRows(ctx, (j) =>
    vehicle ? j.vehicle_id === vehicle.id : j.customer_id === customer.id,
  );
  if (rows.length === 0) return fail("ask_history", said, R.firstVisit(), true);
  return respond(
    "ask_history",
    said,
    R.history({ team, count: rows.length, lastWork: rows[0].text }),
    {
      kind: "answer",
      about: {
        kind: "history",
        customer: customer?.name ?? null,
        customer_hi: customer ? (customer.name_hi ?? customer.name) : null,
        vehicle: vehicle?.label ?? null,
        vehicle_hi: vehicle ? (vehicle.label_hi ?? vehicle.label) : null,
        place: customer?.place ?? null,
        place_hi: customer ? (customer.place_hi ?? customer.place) : null,
        count: rows.length,
        total: null,
      },
      list: rows,
    },
  );
}

function askPending(ctx, said) {
  const rows = listJobs(ctx.db, ctx.shop, ctx.today).filter(
    (j) => j.status === "completed" && j.payment === "pending" && j.total > 0,
  );
  const total = rows.reduce((sum, j) => sum + j.total, 0);
  return respond("ask_pending", said, R.pending(total, rows.length), {
    kind: "answer",
    about: {
      kind: "pending",
      customer: null,
      customer_hi: null,
      vehicle: null,
      vehicle_hi: null,
      place: null,
      place_hi: null,
      count: rows.length,
      total,
    },
    list: rows.map((j) => ({
      title: j.customer ?? "",
      subtitle: j.work?.en ?? "",
      amount: j.total,
      payment: "pending",
      job_id: j.id,
      job: j,
      at: j.completed_at ?? j.at,
      status: j.status,
      text: j.work,
    })),
  });
}

function askCount(ctx, p, said) {
  const all = listJobs(ctx.db, ctx.shop, ctx.today);
  const tests = {
    open: (j) => j.status !== "completed",
    overdue: (j) => j.overdue,
    waiting_parts: (j) => j.status === "waiting_parts",
    to_confirm: (j) => j.status === "completed" && !j.confirmed && ctx.shop.kind === "team",
  };
  const rows = all.filter(tests[p.count] ?? tests.open);
  return respond("ask_count", said, R.count(p.count, rows.length), {
    kind: "answer",
    about: null,
    list: rows.map(jobRow),
  });
}

function askToday(ctx, said) {
  const all = listJobs(ctx.db, ctx.shop, ctx.today);
  const done = all.filter((j) => j.completed_at && istDay(j.completed_at) === ctx.today).length;
  return respond(
    "ask_today",
    said,
    R.today(
      all.filter((j) => j.status !== "completed").length,
      all.filter((j) => j.status === "waiting_parts").length,
      done,
    ),
    { kind: "answer", about: null, list: [] },
  );
}

function confirmJobs(ctx, rows, transcript) {
  if (!isManager(ctx)) return fail("confirm_jobs", transcript, R.managerOnly(), true);
  const waiting = rows.filter((row) => {
    const s = view(ctx, row);
    return s.status === "completed" && !s.confirmed;
  });
  if (waiting.length === 0) return fail("confirm_jobs", transcript, R.confirmed(0), true);
  for (const row of waiting) {
    row.confirmed_at = ctx.nowIso;
    row.confirmed_by = ctx.user.id;
  }
  remember(ctx, { type: "confirm", job_ids: waiting.map((row) => row.id) }, null);
  return respond("confirm_jobs", transcript, R.confirmed(waiting.length), {
    kind: "done",
    can_undo: true,
    count: waiting.length,
    jobs: waiting.map((row) => view(ctx, row)).sort((a, b) => b.number - a.number),
  });
}

const shopJobs = (ctx) => ctx.db.jobs.filter((j) => j.shop_id === ctx.shop.id && !j.deleted);

function sayNow(ctx, input) {
  const screen = input?.screen ?? "jobs";
  const source = input?.source ?? "typed";
  if (!SCREENS.has(screen) || !SOURCES.has(source)) throw apiError("bad_request");
  const hasText = typeof input.text === "string";
  const hasAudio = input.audio !== null && input.audio !== undefined;
  if (hasText === hasAudio) throw apiError("bad_request");
  if (input.create !== undefined && input.create !== null && typeof input.create !== "boolean") {
    throw apiError("bad_request");
  }
  // The mock has no speech service: a recording gets the "no mic here" line, as the real API.
  if (hasAudio) return fail("unknown", null, R.noMic());

  const said = input.text.trim();
  if ([...said].length > MAX_TEXT) throw apiError("too_large");
  let pageJob = null;
  if (input.job_id !== null && input.job_id !== undefined)
    pageJob = liveJob(ctx, jobId(input.job_id));
  if (screen === "job" && !pageJob) throw apiError("bad_request");
  if (!said) return fail("unknown", "", R.notHeard());

  const team = ctx.shop.kind === "team";
  const p = parse(said, world(ctx), { onJob: Boolean(pageJob) });
  const create = input.create === true;

  // The answer to a question card: do what the choice says, whatever the sentence names.
  if (source === "choice" && team) {
    if (create) return createJob(ctx, p, said, p.intent);
    if (pageJob && p.intent !== "correct") return applyUpdate(ctx, pageJob, p, said);
  }

  switch (p.intent) {
    case "undo":
      return undo(ctx, said);
    case "nahi": {
      const last = ctx.session.last;
      if (last && ctx.now.getTime() - last.at < NAHI_UNDO_MS) return undo(ctx, said);
      return fail("unknown", said, R.notUnderstood());
    }
    case "confirm_jobs":
      return confirmJobs(ctx, shopJobs(ctx), said);
    case "correct":
      return correct(ctx, p, said, pageJob);
    case "ask_history":
      return askHistory(ctx, p, said, pageJob);
    case "ask_pending":
      return askPending(ctx, said);
    case "ask_count":
      return askCount(ctx, p, said);
    case "ask_today":
      return askToday(ctx, said);
    case "new_job":
      if (team) return newJobIntent(ctx, p, said, create);
      return soloSave(ctx, p, said, "new_job");
    case "update_job": {
      if (!team) {
        // "Paise mil gaye", with or without the amount, about one pending job marks it paid;
        // anything else is new work.
        const onlyPaid = p.payment === "received" && isPaymentNote(p);
        if (onlyPaid) {
          const pendingOf = p.customer
            ? openJobs(ctx, (j) => j.customer_id === p.customer.id).filter(
                ({ summary: s }) => s.payment === "pending",
              )
            : [];
          const target = pageJob ?? (pendingOf.length === 1 ? pendingOf[0].job : null);
          if (target) return payJob(ctx, target, said);
        }
        return soloSave(ctx, p, said);
      }
      if (create) return createJob(ctx, p, said, "update_job");
      const found = findTeamJob(ctx, p, said, pageJob, "update_job");
      if (found.response) return found.response;
      return applyUpdate(ctx, found.job, p, said);
    }
    default:
      return fail("unknown", said, p.question ? R.noAnswer() : R.notUnderstood());
  }
}

// ---- Read back, then save (hold), what was heard ----------------------------------------------

const hasDevanagari = (text) => /[\u0900-\u097F]/.test(text);

/** `heard`: the sentence with its amounts, phone numbers and the customer's name marked. */
function heardOf(text, names) {
  const spans = [];
  for (const match of text.matchAll(/\d[\d,]*/g)) {
    const digits = match[0].replace(/,/g, "");
    const kind = /^[6-9]\d{9}$/.test(digits) ? "phone" : "money";
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      kind,
      ...(kind === "money" ? { value: Number(digits) } : {}),
    });
  }
  const lower = text.toLowerCase();
  for (const name of names.filter(Boolean)) {
    const at = lower.indexOf(name.toLowerCase());
    if (at >= 0) spans.push({ start: at, end: at + name.length, kind: "name" });
  }
  return { text, spans: spans.sort((a, b) => a.start - b.start) };
}

/** A reply that carries what was heard and the language the speaker used. */
function withHeard(response) {
  const text = typeof response?.transcript === "string" ? response.transcript : null;
  if (!text) return response;
  const job = response.card?.job;
  return {
    ...response,
    heard: heardOf(text, [job?.customer, job?.customer_hi]),
    reply_lang: hasDevanagari(text) ? "hi" : "en",
  };
}

/** What a job looks like to a held sentence: if it moves, the commit is refused. */
function signatureOf(db, id) {
  const row = db.jobs.find((j) => j.id === id);
  if (!row) return "none";
  return JSON.stringify([
    db.updates.filter((u) => u.job_id === id && isLive(u)).map((u) => u.id),
    db.changes.filter((c) => c.job_id === id).length,
    row.confirmed_at,
    row.deleted,
  ]);
}

function restore(db, snapshot) {
  for (const key of Object.keys(db)) delete db[key];
  Object.assign(db, snapshot);
}

const HELD_NEXT = (id) => [
  { action: "commit", label: { hi: "सेव कीजिए", en: "Save it" }, held_id: id },
  { action: "cancel", label: { hi: "रहने दीजिए", en: "Cancel" }, held_id: id },
];

/** A sentence that would save is read back and not saved: the answer carries `held`. */
function holdSay(ctx, input) {
  const snapshot = JSON.parse(JSON.stringify(ctx.db));
  const response = sayNow(ctx, input);
  if (response.card?.kind !== "saved") return withHeard(response);
  const jobId = response.card.job?.id ?? null;
  const signature = signatureOf(snapshot, jobId);
  restore(ctx.db, snapshot);
  const id = newId();
  memory.held.set(id, {
    token: ctx.token,
    input: { ...input, hold: false },
    jobId,
    signature,
    at: ctx.now.getTime(),
    state: "held",
    result: null,
  });
  const card = { ...response.card, can_undo: false };
  const receipt = response.receipt
    ? {
        ...response.receipt,
        status: "held",
        saved: false,
        next: [...HELD_NEXT(id), ...response.receipt.next.filter((n) => n.action !== "undo")],
      }
    : undefined;
  return withHeard({
    ...response,
    card,
    ...(receipt ? { receipt } : {}),
    held: { id, commit_after_ms: HOLD_MS },
  });
}

function say(ctx, input) {
  const { lang, hold } = input ?? {};
  if (lang !== undefined && lang !== null && !SPEECH_LANGS.has(lang)) throw apiError("bad_request");
  if (hold !== undefined && hold !== null && typeof hold !== "boolean") {
    throw apiError("bad_request");
  }
  if (input?.audio && Number(input.audio.size) > MAX_AUDIO_BYTES) throw apiError("too_large");
  if (hold === true && typeof input?.text === "string") return holdSay(ctx, input);
  return withHeard(sayNow(ctx, input));
}

/** The server's own commit of a held sentence: refused when its job moved, dropped when stale. */
function commitHeld(ctx, id) {
  const row = memory.held.get(String(id));
  if (!row || row.token !== ctx.token) throw apiError("not_found");
  if (row.state === "committed") return { status: "committed", response: row.result };
  if (row.state === "cancelled") return { status: "cancelled", response: null };
  if (ctx.now.getTime() - row.at > HELD_GIVE_UP_MS) {
    row.state = "cancelled";
    return { status: "cancelled", response: null };
  }
  row.state = "committed";
  if (signatureOf(ctx.db, row.jobId) !== row.signature) {
    row.result = {
      mode: MODE,
      transcript: row.input.text,
      intent: "answer",
      reply: R.jobChangedMeanwhile(),
      card: errorCard(true),
      ms: { stt: 0, nlu: 4, total: 4 },
    };
  } else {
    row.result = withHeard(sayNow(ctx, row.input));
  }
  return { status: "committed", response: row.result };
}

function pauseHeld(_ctx, _id) {
  return { status: "paused", sweep_after_ms: 20000 };
}

function cancelHeld(ctx, id) {
  const row = memory.held.get(String(id));
  if (!row || row.token !== ctx.token) throw apiError("not_found");
  if (row.state === "committed") return { status: "committed", response: row.result };
  row.state = "cancelled";
  return { status: "cancelled", response: null };
}

// ---- Undo --------------------------------------------------------------------------------------

function undo(ctx, transcript = null) {
  const { db, session } = ctx;
  const last = session.last;
  if (!last) return fail("undo", transcript, R.nothingToUndo(), true);

  if (last.type === "confirm") {
    const rows = db.jobs.filter((j) => last.job_ids.includes(j.id) && j.confirmed_at);
    for (const row of rows) {
      row.confirmed_at = null;
      row.confirmed_by = null;
    }
    session.last = null;
    return respond("undo", transcript, R.okWithdrawn(rows.length), {
      kind: "done",
      can_undo: false,
    });
  }

  if (last.type === "remove") {
    const ids = last.job_ids ?? [last.job_id];
    const gone = db.jobs.filter((j) => ids.includes(j.id) && j.deleted);
    session.last = null;
    if (gone.length === 0) return fail("undo", transcript, R.nothingToUndo(), true);
    for (const row of gone) row.deleted = false;
    return respond("undo", transcript, R.jobBack(), { kind: "done", can_undo: false });
  }

  const row = db.jobs.find((j) => j.id === last.job_id && !j.deleted);
  if (!row) {
    session.last = null;
    return fail("undo", transcript, R.nothingToUndo(), true);
  }
  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("undo", transcript, R.closed(), true);
  // Undo works only while nothing was added to that job after the change it removes.
  const mark = last.mark;
  const addedSince =
    Boolean(mark) &&
    (db.updates.some((u) => u.job_id === row.id && u.id > mark.update && isLive(u)) ||
      db.changes.some((c) => c.job_id === row.id && c.id > mark.change));
  const dropMade = () => {
    if (last.made_vehicle) db.vehicles = db.vehicles.filter((v) => v.id !== last.made_vehicle);
    if (last.made_customer) db.customers = db.customers.filter((c) => c.id !== last.made_customer);
  };

  if (last.type === "update") {
    const update = db.updates.find((u) => u.id === last.update_id);
    const later = db.updates.some((u) => u.job_id === row.id && u.id > last.update_id && isLive(u));
    if (!update || !isLive(update)) {
      session.last = null;
      return fail("undo", transcript, R.nothingToUndo(), true);
    }
    if (later || addedSince) return fail("undo", transcript, R.changedSince(before), true);
    update.deleted_by = ctx.user.id;
    update.deleted_at = ctx.nowIso;
    if (update.creates_job) {
      row.deleted = true;
      dropMade();
    }
    session.last = null;
    return respond("undo", transcript, R.undoDone(before, "update"), {
      kind: "done",
      can_undo: false,
    });
  }

  if (addedSince) return fail("undo", transcript, R.changedSince(before), true);

  if (last.type === "new_job") {
    row.deleted = true;
    for (const update of db.updates) {
      if (update.job_id === row.id && isLive(update)) {
        update.deleted_by = ctx.user.id;
        update.deleted_at = ctx.nowIso;
      }
    }
    dropMade();
    session.last = null;
    return respond("undo", transcript, R.undoDone(before, "new_job"), {
      kind: "done",
      can_undo: false,
    });
  }

  if (last.type === "received") {
    row.received = last.old;
    session.last = null;
    return respond("undo", transcript, R.undoDone(before, "change"), {
      kind: "done",
      can_undo: false,
    });
  }
  if (last.type === "cost") {
    // the cost rows set aside come back, the one made for the new figure goes
    for (const u of db.updates)
      if (last.removed.includes(u.id)) Object.assign(u, { deleted_at: null, deleted_by: null });
    const made = db.updates.find((u) => u.id === last.made);
    if (made) Object.assign(made, { deleted_by: ctx.user.id, deleted_at: ctx.nowIso });
    session.last = null;
    return respond("undo", transcript, R.undoDone(before, "change"), {
      kind: "done",
      can_undo: false,
    });
  }
  if (last.type === "correct") {
    const update = db.updates.find((u) => u.id === last.update_id);
    if (update) update[last.field] = last.old;
  } else if (last.type === "assign") {
    row.assignee_id = last.prev;
  } else if (last.type === "edit") {
    if (last.target === "customer") {
      const customer = byId(db.customers, row.customer_id);
      if (customer) Object.assign(customer, last.prev);
    } else if (last.target === "vehicle") {
      const vehicle = byId(db.vehicles, row.vehicle_id);
      if (vehicle) Object.assign(vehicle, last.prev);
    } else {
      row.complaint = last.prev;
    }
  }
  db.changes = db.changes.filter((c) => c.id !== last.change_id);
  session.last = null;
  return respond("undo", transcript, R.undoDone(before, "change"), {
    kind: "done",
    can_undo: false,
  });
}

// ---- Tap actions -------------------------------------------------------------------------------

const confirmAll = (ctx) => confirmJobs(ctx, shopJobs(ctx), null);
const confirmJob = (ctx, id) => confirmJobs(ctx, [liveJob(ctx, jobId(id))], null);
const markPaid = (ctx, id) => payJob(ctx, liveJob(ctx, jobId(id)), null);

function editJob(ctx, id, body) {
  const row = liveJob(ctx, jobId(id));
  const field = body?.field;
  const value =
    typeof body?.value === "string" ? body.value.trim() : String(body?.value ?? "").trim();
  if (!EDIT_FIELDS.has(field) || !value) throw apiError("bad_request");
  if ([...value].length > MAX_TEXT) throw apiError("too_large");

  if (field === "amount") {
    const amount = parseAmount(value);
    if (amount === null) throw apiError("bad_request");
    return changeUpdateField(ctx, row, "amount", amount, null);
  }
  if (field === "parts_cost") {
    if (!/^(0|[1-9]\d{0,8})$/.test(value)) throw apiError("bad_request");
    return setPartsCost(ctx, row, Number(value));
  }
  if (field === "payment") {
    if (value !== "paid" && !/^[1-9]\d{0,8}$/.test(value)) throw apiError("bad_request");
    return setPayment(ctx, row, value);
  }
  if (field === "received") {
    if (!/^(0|[1-9]\d{0,8})$/.test(value)) throw apiError("bad_request");
    return setReceived(ctx, row, Number(value));
  }
  if (field === "finding" || field === "work_done")
    return setText(ctx, row, field === "finding" ? "diagnosis" : "work_done", value);

  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("correct", null, R.closed(), true);
  // A name typed in Latin gets no Devanagari form: it is shown as typed.
  const typed = isDevanagari(value)
    ? { latin: latinName(value) ?? value, hi: value }
    : { latin: value, hi: null };
  let oldShown;
  let last;
  if (field === "customer") {
    const customer = byId(ctx.db.customers, row.customer_id);
    if (!customer) return fail("correct", null, R.nothingToChange(), true);
    if (key(value) === key(customer.name) || key(value) === key(customer.name_hi)) {
      return fail("correct", null, R.nothingToChange(), true);
    }
    oldShown = { hi: customer.name_hi ?? customer.name, en: customer.name };
    last = { target: "customer", prev: { name: customer.name, name_hi: customer.name_hi } };
    customer.name = typed.latin;
    customer.name_hi = typed.hi;
  } else if (field === "vehicle") {
    const vehicle = byId(ctx.db.vehicles, row.vehicle_id);
    if (!vehicle) return fail("correct", null, R.nothingToChange(), true);
    if (key(value) === key(vehicle.label) || key(value) === key(vehicle.label_hi)) {
      return fail("correct", null, R.nothingToChange(), true);
    }
    oldShown = { hi: vehicle.label_hi ?? vehicle.label, en: vehicle.label };
    last = { target: "vehicle", prev: { label: vehicle.label, label_hi: vehicle.label_hi } };
    vehicle.label = typed.latin;
    vehicle.label_hi = typed.hi;
  } else {
    if (
      row.complaint &&
      (key(value) === key(row.complaint.hi) || key(value) === key(row.complaint.en))
    ) {
      return fail("correct", null, R.nothingToChange(), true);
    }
    oldShown = row.complaint;
    last = { target: "job", prev: row.complaint };
    row.complaint = { hi: value, en: value };
  }
  const change = logChange(ctx, row, null, field, oldShown?.en ?? null, value);
  remember(ctx, { type: "edit", job_id: row.id, change_id: change.id, ...last }, row);
  return respond(
    "correct",
    null,
    R.changed(before, field, oldShown, { hi: typed.hi ?? typed.latin, en: typed.latin }),
    savedCard(ctx, row, {
      line: view(ctx, row).work ?? row.complaint,
      changes: [{ field, value }],
    }),
  );
}

/** `parts_cost`: my cost for the job is exactly this (0 clears it): the cost rows are replaced, profit follows. */
function setPartsCost(ctx, row, value) {
  if (ctx.user.role === "technician") return fail("correct", null, R.managerOnly(), true);
  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("correct", null, R.closed(), true);
  const rows = updatesOf(ctx.db, row.id).filter((u) => isLive(u) && u.amount_kind === "cost");
  const old = rows.reduce((n, u) => n + (u.amount ?? 0), 0);
  if (old === value) return fail("correct", null, R.nothingToChange(), true);
  for (const u of rows) Object.assign(u, { deleted_by: ctx.user.id, deleted_at: ctx.nowIso });
  const made =
    value > 0
      ? makeUpdate(
          ctx,
          row,
          {
            text: null,
            diagnosis: null,
            work_done: null,
            needs: null,
            amount: value,
            amountKind: "cost",
            payment: null,
            status: null,
          },
          "",
        )
      : null;
  remember(
    ctx,
    { type: "cost", job_id: row.id, removed: rows.map((u) => u.id), made: made?.id ?? 0 },
    row,
  );
  return respond(
    "correct",
    null,
    R.changed(before, "parts_cost", old > 0 ? old : null, value),
    savedCard(ctx, row, { line: before.work, changes: [{ field: "parts_cost", value }] }),
  );
}

/** `POST /api/jobs/:id/costs`: one more cost line (description + whole rupees); the cost rows add up, profit follows. */
function addCost(ctx, id, body) {
  if (ctx.user.role === "technician") throw apiError("not_allowed");
  const row = liveJob(ctx, jobId(id));
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const amount = body?.amount;
  if (
    !description ||
    [...description].length > 80 ||
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > 999_999_999
  )
    throw apiError("bad_request");
  const before = view(ctx, row);
  if ((before.cost ?? 0) + amount > 999_999_999) throw apiError("bad_request");
  const made = makeUpdate(
    ctx,
    row,
    {
      text: null,
      diagnosis: null,
      work_done: null,
      needs: null,
      amount,
      amountKind: "cost",
      payment: null,
      status: null,
    },
    "",
    { cost_desc: description },
  );
  remember(ctx, { type: "cost", job_id: row.id, removed: [], made: made.id }, row);
  return respond(
    "add_cost",
    null,
    R.changed(before, "parts_cost", before.cost ?? null, (before.cost ?? 0) + amount),
    savedCard(ctx, row, { line: before.work, changes: [{ field: "parts_cost", value: amount }] }),
  );
}

/** `received`: the whole money received so far (0 pending, the total paid, between part paid). */
function setReceived(ctx, row, value) {
  if (ctx.user.role === "technician") return fail("mark_paid", null, R.managerOnly(), true);
  const before = view(ctx, row);
  if (value > before.total) throw apiError("bad_request");
  if (value === before.paid) return fail("correct", null, R.nothingToChange(), true);
  const old = row.received ?? null;
  row.received = value;
  remember(ctx, { type: "received", job_id: row.id, old }, row);
  return respond(
    "mark_paid",
    null,
    R.changed(before, "payment", before.paid, value),
    savedCard(ctx, row, { line: before.work, changes: [{ field: "received", value }] }),
  );
}

/** `PATCH|DELETE /api/jobs/:id/costs/:itemId`: change or remove one part; the line is rewritten as a new row (a new id). */
function editCost(ctx, id, itemId, body) {
  if (ctx.user.role === "technician") throw apiError("not_allowed");
  const row = liveJob(ctx, jobId(id));
  const line = updatesOf(ctx.db, row.id).find(
    (u) => isLive(u) && u.cost_desc && u.id === Number(itemId),
  );
  if (!line) throw apiError("not_found");
  const remove = body === null;
  const description =
    typeof body?.description === "string" ? body.description.trim() : line.cost_desc;
  const amount = body?.amount ?? line.amount;
  if (!remove) {
    if (!description || [...description].length > 80) throw apiError("bad_request");
    if (!Number.isInteger(amount) || amount < 1 || amount > 999_999_999)
      throw apiError("bad_request");
    if (body?.description === undefined && body?.amount === undefined)
      throw apiError("bad_request");
  }
  const before = view(ctx, row);
  Object.assign(line, { deleted_by: ctx.user.id, deleted_at: ctx.nowIso });
  const made = remove
    ? null
    : makeUpdate(
        ctx,
        row,
        {
          text: null,
          diagnosis: null,
          work_done: null,
          needs: null,
          amount,
          amountKind: "cost",
          payment: null,
          status: null,
        },
        "",
        { cost_desc: description },
      );
  remember(ctx, { type: "cost", job_id: row.id, removed: [line.id], made: made?.id ?? 0 }, row);
  return respond(
    "correct",
    null,
    R.changed(
      before,
      "parts_cost",
      before.cost ?? null,
      (before.cost ?? 0) - line.amount + (remove ? 0 : amount),
    ),
    savedCard(ctx, row, { line: before.work, changes: [{ field: "parts_cost", value: amount }] }),
  );
}
const removeCost = (ctx, id, itemId) => editCost(ctx, id, itemId, null);

/** `payment`: "paid" is the मिले button; the mock has no part payments, so a figure is only taken when it is all that is due. */
function setPayment(ctx, row, value) {
  if (ctx.user.role === "technician") return fail("mark_paid", null, R.managerOnly(), true);
  if (value !== "paid" && Number(value) !== view(ctx, row).due_amount)
    return fail("mark_paid", null, R.nothingToChange(), true);
  return payJob(ctx, row, null);
}

/** `finding` / `work_done`: the newest live text of that field is changed; a job with none gets an update with it. */
function setText(ctx, row, field, value) {
  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("correct", null, R.closed(), true);
  const text = { hi: value, en: value };
  const live = updatesOf(ctx.db, row.id).filter(isLive).reverse();
  const having = live.filter((u) => u[field] !== null);
  if (having.length === 0) {
    const update = makeUpdate(
      ctx,
      row,
      {
        text: null,
        diagnosis: null,
        work_done: null,
        needs: null,
        amount: null,
        payment: null,
        status: null,
        [field]: text,
      },
      "",
    );
    remember(ctx, { type: "update", job_id: row.id, update_id: update.id }, row);
    return respond(
      "correct",
      null,
      R.changed(before, field, null, text),
      savedCard(ctx, row, { line: text, changes: [{ field, value }] }),
    );
  }
  const mine =
    ctx.shop.kind === "solo" || isManager(ctx)
      ? having
      : having.filter((u) => u.author_id === ctx.user.id);
  if (mine.length === 0) return fail("correct", null, R.managerOnly(), true);
  const update = mine[0];
  const old = update[field];
  if (key(value) === key(old.en) || key(value) === key(old.hi))
    return fail("correct", null, R.nothingToChange(), true);
  update[field] = text;
  const change = logChange(ctx, row, update, field, old.en, value);
  remember(
    ctx,
    { type: "correct", job_id: row.id, update_id: update.id, field, old, change_id: change.id },
    row,
  );
  return respond(
    "correct",
    null,
    R.changed(before, field, old, text),
    savedCard(ctx, row, { line: workLine(update) ?? before.work, changes: [{ field, value }] }),
  );
}

/** DELETE /api/jobs/:id: a soft delete, taken back by undo. Not for a technician. */
function removeJob(ctx, id) {
  const row = liveJob(ctx, jobId(id));
  if (ctx.user.role === "technician") return fail("remove_job", null, R.managerOnly(), true);
  const before = view(ctx, row);
  if (before.confirmed && !isManager(ctx)) return fail("remove_job", null, R.closed(), true);
  row.deleted = true;
  remember(ctx, { type: "remove", job_id: row.id }, null);
  return respond("remove_job", null, R.removed(before), { kind: "done", can_undo: true });
}

/** POST /api/jobs/bulk-delete: several jobs removed at once, all or none; one undo takes them all back. */
function removeJobs(ctx, ids) {
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.some((id) => !Number.isInteger(id) || id < 1)
  ) {
    throw apiError("bad_request");
  }
  if (ctx.user.role === "technician") throw apiError("not_allowed");
  const rows = [...new Set(ids)].map((id) => liveJob(ctx, jobId(id)));
  if (rows.some((row) => view(ctx, row).confirmed && !isManager(ctx)))
    throw apiError("not_allowed");
  for (const row of rows) row.deleted = true;
  remember(ctx, { type: "remove", job_ids: rows.map((row) => row.id) }, null);
  return respond("remove_job", null, R.removedMany(rows.length), { kind: "done", can_undo: true });
}

/** POST /api/jobs/:id/assign: the manager gives a job that is not done to a technician, or takes it back (null). */
function assignJob(ctx, id, userId) {
  if (!isManager(ctx)) throw apiError("not_allowed");
  const row = liveJob(ctx, jobId(id));
  if (userId !== null && !Number.isInteger(userId)) throw apiError("bad_request");
  const tech =
    userId === null
      ? null
      : ctx.db.users.find(
          (u) => u.id === userId && u.shop_id === ctx.shop.id && u.role === "technician",
        );
  if (userId !== null && !tech) throw apiError("bad_request");
  const before = view(ctx, row);
  if (before.status === "completed") return fail("schedule", null, R.assignClosed(), true);
  if ((row.assignee_id ?? null) === (tech?.id ?? null))
    return fail("schedule", null, R.nothingToChange(), true);
  const prev = row.assignee_id;
  row.assignee_id = tech?.id ?? null;
  const change = logChange(ctx, row, null, "assignee", before.assignee, tech?.name ?? null);
  remember(ctx, { type: "assign", job_id: row.id, prev, change_id: change.id }, row);
  const after = view(ctx, row);
  return respond(
    "schedule",
    null,
    R.assigned(after, tech?.name ?? null),
    savedCard(ctx, row, {
      line: after.work,
      changes: [{ field: "assignee", value: tech?.name ?? "-" }],
    }),
  );
}

/** GET /api/team/technicians: the shop's technicians with their open jobs, for the picker. Manager only. */
function teamTechnicians(ctx) {
  if (!isManager(ctx)) throw apiError("not_allowed");
  return ctx.db.users
    .filter((u) => u.shop_id === ctx.shop.id && u.role === "technician")
    .map((u) => ({
      id: u.id,
      name: u.name,
      name_hi: u.name_hi ?? u.name,
      open: shopJobs(ctx).filter(
        (j) => j.assignee_id === u.id && view(ctx, j).status !== "completed",
      ).length,
    }));
}

function decide(ctx, updateId, body) {
  const id = jobId(updateId);
  const decision = body?.decision;
  const reason = body?.reason ?? null;
  if (decision !== "yes" && decision !== "no") throw apiError("bad_request");
  if (reason !== null && !REASONS.has(reason)) throw apiError("bad_request");
  const update = ctx.db.updates.find((u) => u.id === id && u.kind === "cost_request" && isLive(u));
  if (!update) throw apiError("not_found");
  liveJob(ctx, update.job_id);
  if (!isManager(ctx)) return fail("decide", null, R.managerOnly(), true);
  update.decision = decision;
  update.reason = decision === "no" ? reason : null;
  update.decided_by = ctx.user.id;
  update.decided_at = ctx.nowIso;
  return respond("decide", null, R.decided(decision, update.amount), {
    kind: "done",
    can_undo: false,
  });
}

// ---- Hisaab, the chat, customers, export, held sentences ---------------------------------------

/** The accounts and the chat are for a solo worker and a manager: a technician is refused. */
function accountsOnly(ctx) {
  if (ctx.user.role === "technician") throw apiError("not_allowed");
}

function hisaab(ctx, options) {
  accountsOnly(ctx);
  const current = ctx.today.slice(0, 7);
  const month = options?.month ?? current;
  if (!isMonth(month) || month > current) throw apiError("bad_request");
  const { from, to } = options ?? {};
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (
    (from || to) &&
    !(day.test(from ?? "") && day.test(to ?? "") && from <= to && from <= ctx.today)
  )
    throw apiError("bad_request");
  const end = [to, ctx.today].sort()[0];
  return hisaabOf(ctx.db, ctx.shop, ctx.today, month, from && to ? { from, to: end } : undefined);
}

const chatOf = (ctx) => {
  ctx.db.chats ??= {};
  ctx.db.chats[ctx.user.id] ??= [];
  return ctx.db.chats[ctx.user.id];
};

function chat(ctx) {
  accountsOnly(ctx);
  return { messages: chatOf(ctx).slice(-CHAT_KEPT) };
}

/** The mock has no speech: a recording reads as the first Ask example. */
function transcribe() {
  return { text: "Is mahine kitna kamaya?" };
}

function ask(ctx, body) {
  accountsOnly(ctx);
  const hasText = typeof body?.text === "string";
  const hasAudio = body?.audio !== null && body?.audio !== undefined;
  if (hasText === hasAudio) throw apiError("bad_request");
  // The mock has no speech service: a recording gets the "no mic here" line, and is not kept.
  if (hasAudio) {
    return {
      mode: MODE,
      transcript: null,
      reply: R.noMic(),
      result: null,
      ms: { stt: 0, nlu: 0, total: 0 },
    };
  }
  const text = body.text.trim();
  if (!text) throw apiError("bad_request");
  if ([...text].length > MAX_TEXT) throw apiError("too_large");
  const { reply, result } = insightOf(ctx.db, ctx.shop, ctx.today, text);
  const messages = chatOf(ctx);
  const add = (fields) => {
    ctx.db.seq.chat = (ctx.db.seq.chat ?? 0) + 1;
    messages.push({ id: ctx.db.seq.chat, at: ctx.nowIso, ...fields });
  };
  add({ role: "user", text, reply: null, result: null });
  add({ role: "app", text: reply.en, reply, result });
  ctx.db.chats[ctx.user.id] = messages.slice(-CHAT_KEPT);
  return { mode: MODE, transcript: null, reply, result, ms: { stt: 0, nlu: 4, total: 4 } };
}

function clearChat(ctx) {
  accountsOnly(ctx);
  ctx.db.chats ??= {};
  ctx.db.chats[ctx.user.id] = [];
  return null;
}

function customer(ctx, id) {
  const wanted = jobId(id);
  const row = ctx.db.customers.find((c) => c.id === wanted && c.shop_id === ctx.shop.id);
  if (!row) throw apiError("not_found");
  const jobs = listJobs(ctx.db, ctx.shop, ctx.today).filter((j) => j.customer_id === row.id);
  const since = ctx.db.jobs
    .filter((j) => j.shop_id === ctx.shop.id && !j.deleted && j.customer_id === row.id)
    .map((j) => j.created_at)
    .sort()[0];
  const sum = (list, pick) => list.reduce((total, j) => total + pick(j), 0);
  return {
    customer: {
      id: row.id,
      name: row.name,
      name_hi: row.name_hi ?? row.name,
      place: row.place ?? null,
      place_hi: row.place_hi ?? row.place ?? null,
      phone: row.phone ?? null,
      since: since ?? null,
    },
    jobs,
    stats: {
      jobs: jobs.length,
      earned: sum(
        jobs.filter((j) => j.status === "completed"),
        (j) => j.total,
      ),
      paid: sum(jobs, (j) => j.paid),
      pending: sum(jobs, (j) => j.due_amount),
    },
    latest: jobs[0] ? job(ctx, jobs[0].id) : null,
  };
}

function mergeCustomer(ctx, id, body) {
  accountsOnly(ctx);
  const from = jobId(id);
  const into = Number(body?.into);
  if (!Number.isInteger(into) || into < 1 || into > 2147483647) throw apiError("bad_request");
  const mine = (cid) => ctx.db.customers.find((c) => c.id === cid && c.shop_id === ctx.shop.id);
  if (from === into || !mine(from) || !mine(into)) throw apiError("not_found");
  for (const row of ctx.db.jobs) if (row.customer_id === from) row.customer_id = into;
  for (const vehicle of ctx.db.vehicles)
    if (vehicle.customer_id === from) vehicle.customer_id = into;
  ctx.db.customers = ctx.db.customers.filter((c) => c.id !== from);
  return { merged: true, into };
}

const exportJobs = (ctx, filters) => {
  accountsOnly(ctx);
  const rows = jobs(ctx, filters).jobs;
  return { filename: "kaamkosh-jobs.pdf", table: tableOfJobs(rows, ctx.today) };
};

// ---- Around the mic: hints, the morning line, the value strip, the bill, learned words ---------

const LINE = (hi, en) => ({ hi, en });

const HINTS = {
  first_run: [
    [
      "नया जॉब, गुप्ता जी की स्कूटी, चेन बदली, आठ सौ",
      "New job, Gupta ji's scooter, chain changed, 800",
      "नया जॉब बनाएँ",
      "Start a job",
    ],
    [
      "शर्मा जी की स्विफ्ट, ब्रेक पैड लगाए, 1500 लिए",
      "Sharma ji ki Swift, brake pad lagaye, 1500 liye",
      "काम और पैसे बताएँ",
      "Say work and money",
    ],
  ],
  jobs: [
    [
      "नया जॉब, गुप्ता जी की स्कूटी, चेन बदली, आठ सौ",
      "New job, Gupta ji's scooter, chain changed, 800",
      "नया जॉब बनाएँ",
      "Start a job",
    ],
    ["किसका पैसा बाकी है?", "Whose money is pending?", "बाकी की सूची", "The pending list"],
    ["आज कितने जॉब बाकी हैं?", "How many jobs are open today?", "गिनती सुनें", "Hear the counts"],
  ],
  job: [
    ["ब्रेक पैड लगाए, 1500", "Brake pad lagaye, 1500", "इस जॉब में जोड़ें", "Add to this job"],
    ["500 रुपये लिए", "500 rupaye liye", "पैसे मिले", "Money received"],
    ["यह जॉब राजू को दो", "Yeh job Raju ko do", "जॉब किसी को दें", "Give the job to someone"],
  ],
  hisaab: [
    ["इस महीने कितना कमाया?", "Is mahine kitna kamaya?", "महीने की कमाई", "This month's earnings"],
    ["किसका कितना बाकी है?", "Kiska kitna baaki hai?", "बाकी की सूची", "The pending list"],
  ],
  ask: [
    ["पिछले हफ़्ते कितना आया?", "Pichhle hafte kitna aaya?", "हफ़्ते का हिसाब", "The week's accounts"],
  ],
};
// A technician is not offered what only a manager does: giving a job to someone, the accounts.
const MANAGER_HINT = /Raju ko do|kamaya|baaki|pending|aaya/i;

function hints(ctx, screen) {
  if (!HINT_SCREENS.has(screen)) throw apiError("bad_request");
  const tech = ctx.user.role === "technician";
  return {
    screen,
    hints: HINTS[screen]
      .filter(([, en]) => !(tech && MANAGER_HINT.test(en)))
      .map(([hi, en, whyHi, whyEn]) => ({ say: LINE(hi, en), why: LINE(whyHi, whyEn) })),
  };
}

function brief(ctx) {
  const all = jobs(ctx, {}).jobs;
  const open = all.filter((j) => j.status !== "completed");
  const dueToday = open.filter((j) => j.due === ctx.today).length;
  const late = open.filter((j) => j.overdue).length;
  const owing = all
    .filter((j) => j.due_amount > 0 && (j.status === "completed" || j.payment === "pending"))
    .sort((a, b) => b.due_amount - a.due_amount);
  const tech = ctx.user.role === "technician";
  const pendingTotal = tech ? null : owing.reduce((sum, j) => sum + j.due_amount, 0);
  const partsEn = [];
  const partsHi = [];
  if (dueToday > 0) {
    partsEn.push(`${dueToday} ${dueToday === 1 ? "job" : "jobs"} due today`);
    partsHi.push(`आज ${dueToday} जॉब देने हैं`);
  }
  if (late > 0) {
    partsEn.push(`${late} late`);
    partsHi.push(`${late} देर से हैं`);
  }
  if (pendingTotal) {
    partsEn.push(`${money(pendingTotal)} pending`);
    partsHi.push(`${money(pendingTotal)} बाकी है`);
  }
  return {
    line: partsEn.length > 0 ? LINE(partsHi.join(", "), partsEn.join(", ")) : null,
    due_today: dueToday,
    late,
    pending_total: pendingTotal,
    pending_jobs: tech
      ? []
      : owing.slice(0, 3).map((j) => ({
          job_id: j.id,
          title: j.labels.title,
          due_amount: money(j.due_amount),
        })),
    say: [
      { say: LINE("आज का काम बताओ", "What is due today?"), why: LINE("आज का काम", "Today's work") },
      ...(tech
        ? []
        : [
            {
              say: LINE("सबका बाकी बताओ", "Tell me who owes"),
              why: LINE("सूची सुनें", "Hear the list"),
            },
          ]),
    ],
  };
}

function today(ctx) {
  const mine = (u) => u.author_id === ctx.user.id && !u.deleted_at;
  const jobIds = new Set(ctx.db.jobs.filter((j) => j.shop_id === ctx.shop.id).map((j) => j.id));
  const rows = ctx.db.updates.filter((u) => jobIds.has(u.job_id) && mine(u));
  const sums = (list) => ({
    sentences: list.length,
    jobs: list.filter((u) => u.creates_job).length,
    money: list
      .filter((u) => u.amount_kind === "payment" || u.payment === "received")
      .reduce((sum, u) => sum + (u.amount ?? 0), 0),
  });
  const day = sums(rows.filter((u) => istDay(u.at) === ctx.today));
  const month = sums(rows.filter((u) => istDay(u.at).slice(0, 7) === ctx.today.slice(0, 7)));
  const tech = ctx.user.role === "technician";
  const line = (n) =>
    LINE(
      `${n.sentences} वाक्य, ${n.jobs} जॉब`,
      `${n.sentences} sentences, ${n.jobs} ${n.jobs === 1 ? "job" : "jobs"}`,
    );
  return {
    sentences: day.sentences,
    jobs_saved: day.jobs,
    money: tech ? null : day.money,
    taps_saved: day.sentences * 4,
    line: line(day),
    month: {
      sentences: month.sentences,
      jobs: month.jobs,
      money: tech ? null : month.money,
      line: line(month),
    },
  };
}

/** The spellings the shop taught the app: one example is there from the start (a team shop). */
function wordsOf(ctx) {
  ctx.db.words ??= [];
  ctx.db.words_seeded ??= [];
  if (!ctx.db.words_seeded.includes(ctx.shop.id)) {
    ctx.db.words_seeded.push(ctx.shop.id);
    if (ctx.shop.kind !== "team") return [];
    const customer = ctx.db.customers.find((c) => c.shop_id === ctx.shop.id);
    if (customer) {
      ctx.db.words.push({
        shop_id: ctx.shop.id,
        entity: "customer",
        id: customer.id,
        name: customer.name,
        alias: `${customer.name}n`,
      });
    }
  }
  return ctx.db.words.filter((w) => w.shop_id === ctx.shop.id);
}

function profileOf(ctx) {
  ctx.db.profiles ??= {};
  ctx.db.profiles[ctx.user.id] ??= {
    address: "",
    profession: "",
    expertise: "",
    areas: "",
    photo: null,
  };
  return {
    name: ctx.user.name,
    mobile: ctx.user.mobile ?? null,
    ...ctx.db.profiles[ctx.user.id],
  };
}

const profile = (ctx) => profileOf(ctx);

function saveProfile(ctx, update) {
  const keep = ctx.db.profiles?.[ctx.user.id] ?? profileOf(ctx);
  const { name, ...rest } = update ?? {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) throw apiError("bad_request");
    ctx.user.name = name.trim();
  }
  ctx.db.profiles = {
    ...ctx.db.profiles,
    [ctx.user.id]: {
      address: keep.address,
      profession: keep.profession,
      expertise: keep.expertise,
      areas: keep.areas,
      photo: keep.photo,
      ...Object.fromEntries(
        Object.entries(rest).filter(([k]) =>
          ["address", "profession", "expertise", "areas", "photo"].includes(k),
        ),
      ),
    },
  };
  return profileOf(ctx);
}

function words(ctx) {
  accountsOnly(ctx);
  return { words: wordsOf(ctx).map(({ shop_id: _shop, ...word }) => word) };
}

function deleteWord(ctx, word) {
  accountsOnly(ctx);
  const id = Number(word?.id);
  if (
    (word?.entity !== "customer" && word?.entity !== "vehicle") ||
    !Number.isInteger(id) ||
    id < 1 ||
    typeof word?.alias !== "string" ||
    word.alias === ""
  ) {
    throw apiError("bad_request");
  }
  wordsOf(ctx);
  ctx.db.words = ctx.db.words.filter(
    (w) =>
      !(
        w.shop_id === ctx.shop.id &&
        w.entity === word.entity &&
        w.id === id &&
        w.alias === word.alias
      ),
  );
  return { ok: true };
}

function bill(ctx, id, kind, options) {
  accountsOnly(ctx);
  const row = liveJob(ctx, jobId(id));
  const summary = view(ctx, row);
  const customer = byId(ctx.db.customers, row.customer_id);
  const remind = kind === "remind";
  const name = summary.customer ?? "";
  const nameHi = summary.customer_hi ?? name;
  const total = `${money(summary.total)}`;
  const dueAmount = `${money(summary.due_amount)}`;
  const L3 = {
    kn: ["ನಮಸ್ಕಾರ", "ಕಡೆಯಿಂದ ಒಂದು ನೆನಪೋಲೆ.", "ನಿಂದ ನಿಮ್ಮ ಬಿಲ್.", "ಒಟ್ಟು", "ಬಾಕಿ"],
    bn: ["নমস্কার", "-এর পক্ষ থেকে একটি মনে করিয়ে দেওয়া।", "-এর বিল।", "মোট", "বাকি"],
    ta: ["வணக்கம்", " சார்பாக ஒரு நினைவூட்டல்.", " இலிருந்து உங்கள் பில்.", "மொத்தம்", "பாக்கி"],
  };
  const three = Object.fromEntries(
    Object.entries(L3).map(([l, [hello, rem, bil, tot, due]]) => [
      l,
      `${hello}${name ? ` ${name}` : ""}, ${ctx.shop.name}${remind ? rem : bil}\n${tot}: ${total}\n${due}: ${dueAmount}`,
    ]),
  );
  const text = LINE(
    `नमस्ते ${nameHi}, ${ctx.shop.name} ${remind ? "की ओर से एक याद दिलाना" : "का बिल"}।\nकुल: ${total}\nबाकी: ${dueAmount}`,
    `Hello ${name}, ${remind ? "a gentle reminder from" : "your bill from"} ${ctx.shop.name}.\nTotal: ${total}\nDue: ${dueAmount}`,
  );
  Object.assign(text, three);
  const phone = customer?.phone ?? null;
  const send = text[options?.lang] ?? text.en;
  return {
    kind: remind ? "remind" : "bill",
    text,
    phone,
    wa_url: phone
      ? `https://wa.me/91${phone}?text=${encodeURIComponent(send)}${options?.lang === "hi" ? "&lang=hi" : ""}`
      : null,
    upi_url: null,
    due: summary.due_amount,
  };
}

/** A customer's phone or place, changed from the job's page (the server reads it as a sentence). */
function editContact(ctx, id, edit) {
  const row = liveJob(ctx, jobId(id));
  const field = edit?.field;
  const value = String(edit?.value ?? "").trim();
  if ((field !== "phone" && field !== "place") || !value) throw apiError("bad_request");
  if ([...value].length > MAX_TEXT) throw apiError("too_large");
  if (ctx.user.role === "technician") return fail("edit_field", null, R.managerOnly());
  const before = view(ctx, row);
  const customer = byId(ctx.db.customers, row.customer_id);
  if (!customer) return fail("edit_field", null, R.nothingToChange(), true);
  const digits = value.replace(/\D/g, "");
  if (field === "phone" && !/^[6-9]\d{9}$/.test(digits)) {
    return fail("edit_field", null, R.badContact(), true);
  }
  const next = field === "phone" ? digits : value;
  const old = field === "phone" ? customer.phone : customer.place;
  if (old === next) return fail("edit_field", null, R.nothingToChange(), true);
  const prev =
    field === "phone"
      ? { phone: customer.phone ?? null }
      : { place: customer.place ?? null, place_hi: customer.place_hi ?? null };
  if (field === "phone") customer.phone = next;
  else {
    customer.place = next;
    customer.place_hi = next;
  }
  const change = logChange(ctx, row, null, field, old, next);
  remember(
    ctx,
    { type: "edit", job_id: row.id, change_id: change.id, target: "customer", prev },
    row,
  );
  return respond(
    "edit_field",
    null,
    R.changed(before, field, old ?? null, next),
    savedCard(ctx, row, { line: before.work, changes: [{ field, value: next }] }),
    { [field]: old ?? null },
  );
}

// ---- The door ----------------------------------------------------------------------------------

const HANDLERS = {
  health,
  login,
  me,
  logout,
  jobs,
  job,
  editJob,
  addCost,
  editCost,
  removeCost,
  removeJob,
  removeJobs,
  assignJob,
  teamTechnicians,
  say,
  undo: (ctx) => undo(ctx, null),
  summary,
  homeDay,
  meHome,
  meRequests,
  confirmAll,
  confirmJob,
  markPaid,
  decide,
  myWork,
  passport,
  hisaab,
  chat,
  ask,
  transcribe,
  clearChat,
  customer,
  mergeCustomer,
  exportJobs,
  commitHeld,
  cancelHeld,
  pauseHeld,
  editContact,
  hints,
  brief,
  today,
  words,
  profile,
  saveProfile,
  deleteWord,
  bill,
  loginOtp,
  signup,
  signupVerify,
};

/**
 * Answer one call. Throws ApiError as the real API would answer with an error status.
 * @param {string} name a key of the seam (`api.<name>`)
 * @param {{ token?: string|null, args?: unknown[], clientId?: string }} request
 */
export function handle(name, { token = null, args = [], clientId } = {}) {
  const handler = HANDLERS[name];
  if (!handler) throw apiError("not_found");
  const db = getDb();
  const at = now();
  const ctx = { db, token, now: at, nowIso: at.toISOString(), today: istDay(at) };

  if (!PUBLIC.has(name)) {
    const session = token ? db.sessions[token] : null;
    const user = session ? byId(db.users, session.user_id) : null;
    const shop = user ? byId(db.shops, user.shop_id) : null;
    // A session whose user is gone (the world was seeded again) is no session.
    if (!session || !user || !shop) throw apiError("no_session");
    ctx.session = session;
    ctx.user = user;
    ctx.shop = shop;
  }

  let replayKey = null;
  if (ONCE.has(name)) {
    if (typeof clientId !== "string" || clientId.length < 1 || clientId.length > 64) {
      throw apiError("bad_request");
    }
    replayKey = `${token}|${clientId}`;
    if (memory.replays.has(replayKey)) return memory.replays.get(replayKey);
  }

  const result = handler(ctx, ...args);
  commit();
  if (replayKey) memory.replays.set(replayKey, result);
  return result;
}
