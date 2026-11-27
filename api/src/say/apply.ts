// Saving, history and undo (design 5.4, 6.1 to 6.5). Every function runs on a ShopDb built inside the caller's
// transaction. Nothing here touches the session or request_log: the pipeline does that.
import type { Card, JobStatus, JobSummary } from "@kaamkosh/shared/types";
import type { HistoryJob, JobFacts, ShopDb } from "../shopdb.ts";
import { istDay } from "../time.ts";
import { toLatin } from "./names.ts";
import * as reply from "./reply.ts";
import type { Found, Note, Outcome, Req, Understood } from "./types.ts";

export type LastChange = {
  kind: "update" | "naya job" | "badlav" | "confirm";
  job_ids: number[];
  update_id: number;
  at: string;
  made_job: boolean;
};

/** An amount said with a payment word and with no finding, work or need (design 6.1). */
export function isPaymentNote(u: Understood): boolean {
  const f = u.fields;
  return f.amount !== null && f.payment !== null && !f.diagnosis && !f.work_done && !f.needs;
}

const errorCard = (line: { hi: string; en: string }): Outcome => ({
  card: { kind: "error", retry: false },
  reply: line,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateLabel(iso: string): string {
  const [, m, d] = istDay(new Date(iso)).split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}
const STATUS_EN: Record<JobStatus, string> = {
  new: "new",
  in_progress: "in progress",
  waiting_parts: "waiting for parts",
  completed: "completed",
};

/** A name said in Devanagari is stored in Latin letters, with the spoken form beside it. */
function customerName(said: string): { name: string; spoken: string | null } {
  const text = said.trim();
  if (!/[ऀ-ॿ]/.test(text)) return { name: text, spoken: null };
  const latin = toLatin(text)
    .split(" ")
    .map((w) => (w ? w[0]?.toUpperCase() + w.slice(1) : w))
    .join(" ");
  return { name: latin, spoken: text };
}

function severalOutcome(jobs: JobSummary[], solo: boolean): Outcome {
  if (solo || jobs.length === 0) return errorCard(reply.r14());
  return {
    reply: reply.r12(jobs.length),
    card: {
      kind: "answer",
      about: null,
      list: jobs.map((j) => ({
        title:
          `${j.number} · ${j.customer ?? "?"} · ${[j.vehicle, j.plate_last4].filter(Boolean).join(" ")}`.trim(),
        subtitle: [STATUS_EN[j.status], j.assignee].filter(Boolean).join(" · "),
        amount: null,
        payment: null,
        job_id: j.id,
      })),
    },
  };
}

async function severalJobs(shop: ShopDb, ids: number[]): Promise<JobSummary[]> {
  return Promise.all(ids.map((id) => shop.summary(id)));
}

export async function applyUpdate(
  u: Understood,
  found: Found,
  req: Req,
  notes: Note[],
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const solo = (await shop.shop()).kind === "solo";
  if (found.kind === "several")
    return { ...severalOutcome(await severalJobs(shop, found.job_ids), solo), change: null };
  if (found.kind === "no_active" || found.kind === "none_fit")
    return { ...errorCard(reply.r13()), change: null };
  if (found.kind === "none_named") return { ...errorCard(reply.r14()), change: null };

  const f = u.fields;
  const paymentNote = isPaymentNote(u);
  const kind = f.amount === null ? null : paymentNote ? "payment" : (f.amount_kind ?? "charged");

  let jobId: number;
  let madeJob = false;
  let chosenBy: "named" | "page" | "recent" | "choice" | null = null;
  if (found.kind === "job") {
    jobId = found.job_id;
    chosenBy = found.chosen_by;
  } else {
    // The solo rule: always a new job with one update, under the customer when one is named.
    let customerId = found.customer_id;
    if (customerId === null && found.new_name) {
      const c = customerName(found.new_name);
      customerId = await shop.insertCustomer(c);
    }
    jobId = (
      await shop.insertJob({
        customerId,
        machineId: null,
        complaint: null,
        assignedTo: null,
        createdBy: req.userId,
        at: now,
      })
    ).id;
    madeJob = true;
    chosenBy = customerId !== null ? "named" : null;
  }

  const hadPrice = !madeJob && (await shop.hasPricedUpdate(jobId));
  const status = f.status ?? (solo ? "completed" : null);
  const updateId = await shop.insertUpdate({
    jobId,
    userId: req.userId,
    transcript: req.transcript,
    diagnosis: f.diagnosis,
    work: f.work_done,
    needs: f.needs,
    amount: f.amount,
    kind,
    payment: f.payment,
    status,
    chosenBy,
    source: req.source,
    at: now,
  });
  await shop.recompute(jobId);

  const summary = await shop.summary(jobId);
  const facts = await shop.jobFacts(jobId);
  const saveFacts = {
    customer: facts?.customer ?? null,
    customerSpoken: facts?.customer_spoken ?? null,
    vehicle: facts?.vehicle ?? null,
    vehicleSpoken: facts?.vehicle_spoken ?? null,
    jobNumber: summary.number,
    diagnosis: f.diagnosis,
    work: f.work_done,
    needs: f.needs,
    amount: f.amount,
    kind,
    payment: f.payment,
    // The implied "completed" of a solo job is not spoken, so it is not read back.
    status: f.status,
  } as const;
  let line = solo ? reply.r2(saveFacts) : reply.r1(saveFacts);
  const extra: { hi: string; en: string }[] = [];
  if (hadPrice && !paymentNote && (kind === "charged" || kind === "total"))
    extra.push(reply.r3(summary.total));
  if (notes.includes("amount_dropped")) extra.push(reply.r4());
  if (notes.includes("two_amounts") && f.amount !== null) extra.push(reply.r5(f.amount));
  line = {
    hi: [line.hi, ...extra.map((e) => e.hi)].join(" "),
    en: [line.en, ...extra.map((e) => e.en)].join(" "),
  };

  const changes: { field: string; value: string | number }[] = [];
  const push = (field: string, value: string | number | null) => {
    if (value !== null) changes.push({ field, value });
  };
  push("diagnosis", f.diagnosis);
  push("work_done", f.work_done);
  push("needs", f.needs);
  push("amount", f.amount);
  push("amount_kind", kind);
  push("payment", f.payment);
  push("status", f.status);

  const card: Card = { kind: "saved", job: summary, changes, can_undo: true };
  return {
    card,
    reply: line,
    change: {
      kind: "update",
      job_ids: [jobId],
      update_id: updateId,
      at: now.toISOString(),
      made_job: madeJob,
    },
  };
}

// ---------------------------------------------------------------- history (design 6.5)

/** `{work}` of a job: its work_done lines, the last two when more; else its finding; else its complaint. */
function workOf(j: HistoryJob): string | null {
  const works = j.updates.map((x) => x.work_done).filter((x): x is string => !!x);
  if (works.length > 0) return works.slice(-2).join(", ");
  const finding = [...j.updates].reverse().find((x) => x.diagnosis)?.diagnosis;
  return finding ?? j.complaint ?? null;
}

function historyRows(jobs: HistoryJob[]): Extract<Card, { kind: "answer" }>["list"] {
  const rows = jobs.flatMap((j) =>
    j.updates.map((x) => ({
      id: x.id,
      title: [x.work_done ?? x.diagnosis, x.needs].filter(Boolean).join(", ") || x.transcript,
      subtitle: `${x.author} · ${dateLabel(x.at)}`,
      amount: x.amount,
      payment: x.payment,
      job_id: j.id as number | null,
    })),
  );
  return rows.sort((a, b) => b.id - a.id).map(({ id: _id, ...row }) => row);
}

type About = NonNullable<Extract<Card, { kind: "answer" }>["about"]>;

function answer(
  line: { hi: string; en: string },
  about: About | null,
  jobs: HistoryJob[],
): Outcome {
  return { reply: line, card: { kind: "answer", about, list: historyRows(jobs) } };
}

/** The answer for a customer or vehicle with `jobs` live jobs, none of them the active one. */
function visits(jobs: HistoryJob[], about: About, solo: boolean): Outcome {
  if (jobs.length === 0) return answer(reply.r9(), { ...about, count: 0 }, []);
  const last = jobs[jobs.length - 1] as HistoryJob;
  const line = solo ? reply.r8(jobs.length, workOf(last)) : reply.r7(jobs.length, workOf(last));
  return answer(line, { ...about, count: jobs.length }, jobs);
}

const aboutOf = (f: {
  customer: string | null;
  vehicle?: string | null;
  place: string | null;
}): About => ({
  customer: f.customer ?? "",
  vehicle: f.vehicle ?? null,
  place: f.place,
  count: 0,
});

async function refTarget(
  shop: ShopDb,
  ref: string,
): Promise<{ target: { machineId: number } | { customerId: number }; about: About } | null> {
  const id = Number(ref.slice(1));
  const entry = (await shop.entries()).find((e) => e.ref === ref);
  if (!entry || !Number.isInteger(id)) return null;
  return {
    target: ref.startsWith("v") ? { machineId: id } : { customerId: id },
    about: aboutOf({ customer: entry.customer, vehicle: entry.vehicle, place: entry.place }),
  };
}

export async function applyHistory(_u: Understood, found: Found, shop: ShopDb): Promise<Outcome> {
  const solo = (await shop.shop()).kind === "solo";
  switch (found.kind) {
    case "none_named":
      return errorCard(reply.r11());
    case "none_fit":
      return answer(reply.r10(), null, []);
    case "several":
      return severalOutcome(await severalJobs(shop, found.job_ids), solo);
    case "customer": {
      if (found.customer_id === null) {
        return found.new_name ? answer(reply.r10(), null, []) : errorCard(reply.r11());
      }
      const customerId = found.customer_id;
      const entry = (await shop.entries()).find((e) => e.ref === `c${customerId}`);
      const jobs = await shop.historyJobs({ customerId });
      return visits(
        jobs,
        aboutOf({ customer: entry?.customer ?? "", place: entry?.place ?? null }),
        true,
      );
    }
    case "no_active": {
      const t = await refTarget(shop, found.ref);
      if (!t) return answer(reply.r10(), null, []);
      return visits(await shop.historyJobs(t.target), t.about, solo);
    }
    case "job":
      return historyOfJob(await shop.jobFacts(found.job_id), found.job_id, shop, solo);
  }
}

async function historyOfJob(
  f: JobFacts | null,
  jobId: number,
  shop: ShopDb,
  solo: boolean,
): Promise<Outcome> {
  if (!f) return answer(reply.r10(), null, []);
  const target =
    f.machine_id !== null
      ? { machineId: f.machine_id }
      : f.customer_id !== null
        ? { customerId: f.customer_id }
        : null;
  const all = target ? await shop.historyJobs(target) : [];
  const current = all.find((j) => j.id === jobId);
  const earlier = all.filter((j) => j.id !== jobId);
  const about = aboutOf({ customer: f.customer, vehicle: f.vehicle, place: f.place });

  // The newest live update of the active job that has a finding, work or need: the handover line (reply 6).
  const withText = [...(current?.updates ?? [])]
    .reverse()
    .find((x) => x.diagnosis || x.work_done || x.needs);
  if (withText) {
    const text = [withText.work_done ?? withText.diagnosis, withText.needs]
      .filter(Boolean)
      .join(", ");
    return answer(
      reply.r6(withText.author, text, f.status, earlier.length),
      { ...about, count: earlier.length },
      all,
    );
  }
  if (earlier.length === 0)
    return answer(reply.r9(), { ...about, count: 0 }, current ? [current] : []);
  return visits(earlier, about, solo);
}

// ---------------------------------------------------------------- undo (design 6.3)

export async function applyUndo(
  last: LastChange | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { cleared: boolean }> {
  const jobId = last?.job_ids[0];
  if (!last || jobId === undefined) return { ...errorCard(reply.r16()), cleared: false };
  const facts = await shop.jobFacts(jobId);
  // The job is already gone (removed some other way): there is nothing left to remove.
  if (!facts) return { ...errorCard(reply.r16()), cleared: true };

  if (await shop.hasUpdatesAfter(jobId, last.update_id)) {
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), cleared: false };
  }
  await shop.markUpdateDeleted(last.update_id, req.userId, now);
  if (last.made_job) await shop.markJobDeleted(jobId, req.userId, now);
  else await shop.recompute(jobId);
  return {
    card: { kind: "done" },
    reply: reply.r15(facts.customer, facts.customer_spoken, last.kind),
    cleared: true,
  };
}
