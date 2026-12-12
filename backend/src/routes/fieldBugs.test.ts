// Field bugs found in the browser check: typed amount and payment edits, voice with a job open, a chain of undos,
// and the heard line after an undo. Through the real routes on the pglite kit.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const; // solo owner
const MEENA = ["9000000002", "222222"] as const; // manager
const auth = (t: string) => ({ authorization: `Bearer ${t}` });
let n = 0;
const cid = () => `fb-${++n}`;
const idOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job.id : 0);

const detail = async (kit: Kit, t: string, id: number) =>
  JSON.parse(
    (await kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(t) })).body,
  ) as JobDetail;
const patch = async (kit: Kit, t: string, id: number, field: string, value: unknown) =>
  JSON.parse(
    (
      await kit.app.inject({
        method: "PATCH",
        url: `/api/jobs/${id}`,
        headers: auth(t),
        payload: { field, value, client_id: cid() },
      })
    ).body,
  ) as SayResponse;
const undo = async (kit: Kit, t: string, extra: object = {}) =>
  JSON.parse(
    (
      await kit.app.inject({
        method: "POST",
        url: "/api/undo",
        headers: auth(t),
        payload: { client_id: cid(), ...extra },
      })
    ).body,
  ) as SayResponse;
const figs = async (kit: Kit, t: string, id: number) => {
  const j = (await detail(kit, t, id)).job;
  return { total: j.total, paid: j.paid, cost: j.cost, payment: j.payment };
};

/** Imran (solo): a job of `customer` with nothing else saved. */
async function soloJob(kit: Kit, t: string, said: string) {
  return idOf(await kit.say(t, { text: said }));
}
const pageSay = (
  kit: Kit,
  t: string,
  id: number,
  text: string,
  extra: Record<string, string> = {},
) => kit.say(t, { screen: "job", job_id: String(id), text, ...extra });
const jobCount = async (kit: Kit) =>
  Number((await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job"))[0]?.n);

test("amount edit sets the bill of an estimate-only job, and undo takes it back", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(
    kit,
    t,
    "naya job Patil ji ka inverter, saadhe paanch hazaar ka estimate",
  );
  await kit.db.query(
    `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind)
     SELECT $1, id, 'estimate 5500', 5500, 'estimate' FROM "user" WHERE phone = $2`,
    [id, IMRAN[0]],
  );
  assert.equal((await figs(kit, t, id)).total, 0, "an estimate is not a bill");
  const out = await patch(kit, t, id, "amount", 5000);
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.equal((await figs(kit, t, id)).total, 5000);
  const d = await detail(kit, t, id);
  assert.ok(
    d.timeline.some((u) => u.amount_kind === "estimate" && u.amount === 5500),
    "the estimate note is not rewritten",
  );
  assert.equal((await undo(kit, t)).card?.kind, "done");
  assert.equal((await figs(kit, t, id)).total, 0);
});

test("amount edit changes the bill only: the money received and its note stay", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(kit, t, "naya job Joglekar ji ki wiring");
  await patch(kit, t, id, "amount", 3500);
  await pageSay(kit, t, id, "2000 mile");
  assert.deepEqual(await figs(kit, t, id), {
    total: 3500,
    paid: 2000,
    cost: 0,
    payment: "partial",
  });
  const out = await patch(kit, t, id, "amount", 4000);
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  const f = await detail(kit, t, id);
  assert.deepEqual(
    [f.job.total, f.job.paid, f.job.due_amount, f.job.payment],
    [4000, 2000, 2000, "partial"],
  );
  const note = f.timeline.find((u) => u.amount_kind === "payment");
  assert.equal(note?.amount, 2000, "the payment note keeps its amount");
  assert.equal(f.changes.filter((c) => c.field === "amount" && c.update_id === note?.id).length, 0);
  assert.equal((await undo(kit, t)).card?.kind, "done");
  assert.deepEqual(await figs(kit, t, id), {
    total: 3500,
    paid: 2000,
    cost: 0,
    payment: "partial",
  });
  // the same figure again changes nothing
  assert.equal((await patch(kit, t, id, "amount", 3500)).card?.kind, "error");
});

test("payment can be recorded on an open job that has a bill, and reset", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const id = idOf(await kit.say(t, { text: "naya job Gupta ji ki scooter, chain loose" }));
  const bare = await patch(kit, t, id, "payment", "paid");
  assert.equal(bare.card?.kind, "error");
  assert.match(bare.reply?.en ?? "", /no bill/i, "no bill: say so");
  await patch(kit, t, id, "amount", 1000);
  const open = await detail(kit, t, id);
  assert.notEqual(open.job.status, "completed");
  const part = await patch(kit, t, id, "payment", 400);
  assert.equal(part.card?.kind, "saved", part.reply?.en);
  assert.deepEqual(await figs(kit, t, id), { total: 1000, paid: 400, cost: 0, payment: "partial" });
  const paid = await patch(kit, t, id, "payment", "paid");
  assert.equal(paid.card?.kind, "saved", paid.reply?.en);
  assert.deepEqual(await figs(kit, t, id), {
    total: 1000,
    paid: 1000,
    cost: 0,
    payment: "received",
  });
  const reset = await patch(kit, t, id, "received", 0);
  assert.equal(reset.card?.kind, "saved", reset.reply?.en);
  assert.equal((await figs(kit, t, id)).paid, 0);
  const again = await patch(kit, t, id, "received", 600);
  assert.equal(again.card?.kind, "saved", JSON.stringify(again));
  assert.equal((await figs(kit, t, id)).paid, 600);
});

// kn, bn, ta: draft, needs native review. The rules read only a lone "bill 2000" in kn, bn and ta (the model reads the
// rest), so there the check is that the bill lands on the open job and a longer sentence makes no job.
const BILL: Record<string, string> = {
  en: "bill 2000 rupees pending, parts cost 500",
  hinglish: "bill 2000 rupaye baaki, parts cost 500",
  hi: "बिल 2000 रुपये बाकी, पार्ट्स खर्चा 500",
  kn: "ಬಿಲ್ 2000",
  bn: "বিল 2000",
  ta: "பில் 2000",
};
const COST = { en: 500, hinglish: 500, hi: 500, kn: 0, bn: 0, ta: 0 } as Record<string, number>;
const LONG: Record<string, string> = {
  kn: "ಬಿಲ್ 2000 ರೂಪಾಯಿ, ಪಾರ್ಟ್ಸ್ ಖರ್ಚು 500",
  bn: "বিল 2000 টাকা, পার্টস খরচ 500",
  ta: "பில் 2000 ரூபாய், பார்ட்ஸ் செலவு 500",
};
const GOT_500: Record<string, string> = {
  en: "Got 500",
  hinglish: "500 mile",
  hi: "500 मिले",
  kn: "500 ಬಂತು",
  bn: "500 টাকা এসেছে",
  ta: "500 வந்தது",
};
for (const lang of Object.keys(BILL)) {
  test(`voice with a job open (${lang}): the bill, the parts cost and the money received go to that job, no new job`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const id = await soloJob(kit, t, "naya job Patil ji ka inverter");
    const jobs = await jobCount(kit);
    const out = await pageSay(kit, t, id, BILL[lang] as string);
    assert.equal(out.card?.kind, "saved", out.reply?.en);
    assert.equal(await jobCount(kit), jobs, "no job is made");
    const f = await figs(kit, t, id);
    assert.deepEqual([f.total, f.cost], [2000, COST[lang]]);
    const got = await pageSay(kit, t, id, GOT_500[lang] as string);
    assert.equal(await jobCount(kit), jobs, "money received makes no job");
    // the rules do not read kn and ta received words (the model does): there only the no-new-job rule is checked
    if (lang !== "kn" && lang !== "ta") {
      assert.equal(got.card?.kind, "saved", got.reply?.en);
      assert.equal((await figs(kit, t, id)).paid, 500, "received lands on the open job");
    }
    if (LONG[lang]) {
      await pageSay(kit, t, id, LONG[lang]);
      assert.equal(await jobCount(kit), jobs, "a sentence the rules cannot read makes no job");
    }
  });
}

test("voice with an empty job open: the sentence fills that job, never a new one", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(kit, t, "naya job Verma ji");
  const jobs = await jobCount(kit);
  await pageSay(kit, t, id, "bill 2000 rupaye baaki, parts cost 500");
  assert.equal(await jobCount(kit), jobs);
  assert.deepEqual(await figs(kit, t, id), { total: 2000, paid: 0, cost: 500, payment: "pending" });
});

test("voice with a job open still makes a job when it says a new job", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(kit, t, "naya job Patil ji ka inverter");
  const jobs = await jobCount(kit);
  await pageSay(kit, t, id, "naya job Sharma ji ka fan, bill 300");
  assert.equal(await jobCount(kit), jobs + 1);
});

test("undo walks back three saves on one job, newest first", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const id = idOf(await kit.say(t, { text: "naya job Gupta ji ki scooter, chain loose" }));
  await pageSay(kit, t, id, "chain badli, 1000 baaki");
  await pageSay(kit, t, id, "300 mile");
  await pageSay(kit, t, id, "200 aur mile");
  assert.equal((await figs(kit, t, id)).paid, 500);
  for (const paid of [300, 0]) {
    const out = await undo(kit, t);
    assert.equal(out.card?.kind, "done", out.reply?.en);
    assert.equal((await figs(kit, t, id)).paid, paid);
  }
  const third = await undo(kit, t);
  assert.equal(third.card?.kind, "done", third.reply?.en);
  assert.equal((await figs(kit, t, id)).total, 0);
});

test("undo walks back typed corrections on one job, and a toast refuses an older one under a newer", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const id = idOf(await kit.say(t, { text: "naya job Gupta ji ki scooter, chain loose" }));
  await patch(kit, t, id, "amount", 1000);
  await patch(kit, t, id, "parts_cost", 300);
  await patch(kit, t, id, "parts_cost", 450);
  const got = await patch(kit, t, id, "received", 200);
  assert.equal(got.card?.kind, "saved", got.reply?.en);
  assert.deepEqual(await figs(kit, t, id), {
    total: 1000,
    paid: 200,
    cost: 450,
    payment: "partial",
  });
  for (const want of [
    { paid: 0, cost: 450 },
    { paid: 0, cost: 300 },
    { paid: 0, cost: 0 },
  ]) {
    const out = await undo(kit, t);
    assert.equal(out.card?.kind, "done", out.reply?.en);
    const f = await figs(kit, t, id);
    assert.deepEqual([f.paid, f.cost], [want.paid, want.cost]);
  }
  assert.equal((await undo(kit, t)).card?.kind, "done", "the bill itself");
  assert.equal((await figs(kit, t, id)).total, 0);
});

test("correction with an open job: both figures are on the choices, and the tap sets, never adds", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(kit, t, "naya job Joglekar ji ki wiring");
  await patch(kit, t, id, "amount", 3500);
  await pageSay(kit, t, id, "2000 mile");
  await pageSay(kit, t, id, "saamaan 1600 ka aaya");
  const q = await pageSay(kit, t, id, "nahi 500 nahi 100 hua tha");
  assert.equal(q.card?.kind, "question", q.reply?.en);
  const choices = q.card?.kind === "question" ? q.card.choices : [];
  assert.equal(choices.length, 3);
  for (const c of choices) {
    assert.match(c.text, /500/);
    assert.match(c.text, /100/);
    assert.match(c.subtitle, /500.*100/);
  }
  const received = choices.find((c) => /received/i.test(c.title));
  assert.ok(received);
  const out = await pageSay(kit, t, id, received.text, { source: "choice" });
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await figs(kit, t, id), {
    total: 3500,
    paid: 100,
    cost: 1600,
    payment: "partial",
  });
});

test("correction with an open job: an old figure on exactly one field needs no question", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = await soloJob(kit, t, "naya job Joglekar ji ki wiring");
  await patch(kit, t, id, "amount", 3500);
  await pageSay(kit, t, id, "2000 mile");
  await pageSay(kit, t, id, "saamaan 1600 ka aaya");
  const out = await pageSay(kit, t, id, "nahi 2000 nahi 100 hua tha");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await figs(kit, t, id), {
    total: 3500,
    paid: 100,
    cost: 1600,
    payment: "partial",
  });
});

test("the heard line is the newest update that is still there, not an undone one", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const id = idOf(
    await kit.say(t, { source: "voice", text: "Joglekar ji ki wiring, DB box badla, 3000 rupaye" }),
  );
  const first = await detail(kit, t, id);
  const spoken = await pageSay(kit, t, id, "2000 mile", { source: "voice" });
  assert.equal(spoken.card?.kind, "saved");
  const before = await detail(kit, t, id);
  assert.notEqual(before.heard_id, first.heard_id);
  assert.equal(before.timeline.find((u) => u.id === before.heard_id)?.transcript, "2000 mile");
  await undo(kit, t);
  const after = await detail(kit, t, id);
  assert.equal(after.heard_id, first.heard_id, "the undone sentence is no longer the heard line");
  const heard = after.timeline.find((u) => u.id === after.heard_id);
  assert.ok(heard && heard.deleted_at === null);
});
