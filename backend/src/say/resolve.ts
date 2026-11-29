// Finding the job (design 5.3). A spoken name beats the open page, unless it names the page's own customer or vehicle.
// A tapped choice fixes the job whatever the sentence names. The 2-minute rule (P1 item 1) is the caller's `recent`:
// the job this session touched in the last 2 minutes, passed only where the rule applies.
import type { ShopDb } from "../shopdb.ts";
import type { Found, ParseCtx, Understood } from "./types.ts";

export async function buildCtx(shop: ShopDb, onJobPage: boolean): Promise<ParseCtx> {
  const [info, entries, members, jobNumbers] = await Promise.all([
    shop.shop(),
    shop.entries(),
    shop.members(),
    shop.jobNumbers(),
  ]);
  return {
    shopKind: info.kind,
    onJobPage,
    entries,
    members: members.map((m) => ({ name: m.name, name_spoken: m.name_spoken })),
    jobNumbers,
  };
}

/** The entry ref of a job's vehicle, or of its customer when it has no vehicle. */
async function pageRef(shop: ShopDb, pageJobId: number): Promise<string | null> {
  const f = await shop.jobFacts(pageJobId);
  if (!f) return null;
  return f.machine_id !== null
    ? `v${f.machine_id}`
    : f.customer_id !== null
      ? `c${f.customer_id}`
      : null;
}

async function resolveSolo(
  u: Understood,
  ctx: ParseCtx,
  pageJobId: number | null,
  shop: ShopDb,
): Promise<Found> {
  const t = u.target;
  const known = t.ref !== null ? ctx.entries.find((e) => e.ref === t.ref) : undefined;
  if (known?.ref.startsWith("c")) {
    return { kind: "customer", customer_id: Number(known.ref.slice(1)), new_name: null };
  }
  // Customers fit, or one the model picked that nobody named: never guessed. Asking which, by place, is P1;
  // for now each one's newest job is listed and the speaker says it again (reply 12).
  if (t.ref === null && t.alternatives.length > 0) {
    // The open page's customer among them: that customer, as on a shop's job page (design 5.3).
    const page = pageJobId !== null ? await shop.jobFacts(pageJobId) : null;
    if (page?.customer_id != null && t.alternatives.includes(`c${page.customer_id}`))
      return { kind: "customer", customer_id: page.customer_id, new_name: null };
    const jobIds: number[] = [];
    for (const ref of t.alternatives) {
      if (!ref.startsWith("c") || !ctx.entries.some((e) => e.ref === ref)) continue;
      const newest = (await shop.historyJobs({ customerId: Number(ref.slice(1)) })).at(-1);
      if (newest) jobIds.push(newest.id);
    }
    return { kind: "several", job_ids: jobIds };
  }
  if (t.customer_said) return { kind: "customer", customer_id: null, new_name: t.customer_said };
  if (pageJobId !== null && !t.named) {
    const f = await shop.jobFacts(pageJobId);
    return { kind: "customer", customer_id: f?.customer_id ?? null, new_name: null };
  }
  return { kind: "customer", customer_id: null, new_name: null };
}

export async function resolve(
  u: Understood,
  ctx: ParseCtx,
  pageJobId: number | null,
  shop: ShopDb,
  opts: { choice?: boolean; recent?: number | null } = {},
): Promise<Found> {
  if (opts.choice && pageJobId !== null)
    return { kind: "job", job_id: pageJobId, chosen_by: "choice" };
  // "yeh job ...": the caller found the job this session just touched; nothing was named, so that is the one.
  if (opts.recent != null && pageJobId === null && !u.target.named)
    return { kind: "job", job_id: opts.recent, chosen_by: "recent" };
  if (ctx.shopKind === "solo") return resolveSolo(u, ctx, pageJobId, shop);
  const t = u.target;

  // Nothing named, on a job page: that job.
  if (pageJobId !== null && !t.named) return { kind: "job", job_id: pageJobId, chosen_by: "page" };

  // A job number reaches a job of any age.
  if (t.job_number !== null) {
    const id = await shop.jobByNumber(t.job_number);
    return id === null ? { kind: "none_fit" } : { kind: "job", job_id: id, chosen_by: "named" };
  }

  const page = pageJobId !== null ? await pageRef(shop, pageJobId) : null;
  const pageJob = (): Found => ({ kind: "job", job_id: pageJobId as number, chosen_by: "page" });
  const valid = (ref: string) => ctx.entries.some((e) => e.ref === ref);

  // One entry fits.
  if (t.ref !== null) {
    if (!valid(t.ref)) return { kind: "none_fit" };
    if (t.ref === page) return pageJob();
    const active = await shop.activeJobsOf(t.ref);
    const first = active[0];
    return first
      ? { kind: "job", job_id: first.id, chosen_by: "named" }
      : { kind: "no_active", ref: t.ref };
  }

  // Two or three fit. Only refs from this shop's list count.
  const alts = t.alternatives.filter(valid);
  if (alts.length > 0) {
    if (page !== null && alts.includes(page)) return pageJob();
    const jobIds: number[] = [];
    for (const ref of alts) {
      const first = (await shop.activeJobsOf(ref))[0];
      if (first) jobIds.push(first.id);
    }
    // A lone alternative is an entry the model picked that nobody named: asked about, never saved to.
    if (jobIds.length > 1 || alts.length === 1) return { kind: "several", job_ids: jobIds };
    const only = jobIds[0];
    if (only !== undefined) return { kind: "job", job_id: only, chosen_by: "named" };
    return { kind: "no_active", ref: alts[0] as string };
  }

  if (t.named) return { kind: "none_fit" };
  if (opts.recent != null) return { kind: "job", job_id: opts.recent, chosen_by: "recent" };
  return { kind: "none_named" };
}
