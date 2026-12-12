// Editing, deleting and assigning a job by voice, in English, Hindi and Hinglish, through the real pipeline.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { HeldResult, JobDetail, JobSummary, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

type Rig = { kit: Kit; meena: string; raju: string; id: number; number: number };
async function rig(
  said = "chain badli, 1000 baaki",
  customer = "Gupta ji ki scooter",
): Promise<Rig> {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const made = await kit.say(meena, { text: `naya job ${customer}, chain loose` });
  assert.equal(made.card?.kind, "saved", made.reply?.en);
  const job = made.card?.kind === "saved" ? made.card.job : null;
  assert.ok(job);
  if (said) await kit.say(meena, { screen: "job", job_id: String(job.id), text: said });
  return { kit, meena, raju, id: job.id, number: job.number };
}
const page = (r: Rig, t: string, text: string, extra: Record<string, string> = {}) =>
  r.kit.say(t, { screen: "job", job_id: String(r.id), text, ...extra });
const detail = async (r: Rig, id = r.id) =>
  JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(r.meena) }))
      .body,
  ) as JobDetail;
const exists = async (r: Rig, id = r.id) =>
  (await r.kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(r.meena) }))
    .statusCode === 200;
const post = async (r: Rig, url: string) =>
  JSON.parse(
    (await r.kit.app.inject({ method: "POST", url, headers: auth(r.meena) })).body,
  ) as HeldResult;

test("amount: 'amount 700 kar do', Hindi, and 'change amount to 700' set the bill; 'nahi 1200' fixes it", async () => {
  for (const said of ["amount 700 kar do", "अमाउंट 700 कर दो", "change amount to 700"]) {
    const r = await rig();
    const out = await page(r, r.meena, said);
    assert.equal(out.intent, "correct", said);
    assert.equal((await detail(r)).job.total, 700, said);
  }
  const r = await rig();
  await page(r, r.meena, "amount 700 kar do");
  assert.equal((await page(r, r.meena, "nahi 1200")).intent, "correct");
  assert.equal((await detail(r)).job.total, 1200);
});

test("parts cost: set by 'parts cost 300', Hindi, 'set parts cost to 300'; a second one replaces it", async () => {
  for (const said of [
    "parts cost 300",
    "पार्ट्स कॉस्ट 300",
    "set parts cost to 300",
    "parts ka kharcha 300",
  ]) {
    const r = await rig();
    const out = await page(r, r.meena, said);
    assert.equal(out.intent, "correct", said);
    const d = await detail(r);
    assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [1000, 300, 700], said);
  }
  const r = await rig();
  await page(r, r.meena, "parts cost 300");
  await page(r, r.meena, "parts cost 450");
  assert.equal((await detail(r)).job.cost, 450, "replaced, not added");
  // by job number, from the home page
  const out = await r.kit.say(r.meena, { screen: "home", text: `job ${r.number} parts cost 200` });
  assert.equal(out.intent, "correct", out.reply?.en);
  assert.equal((await detail(r)).job.cost, 200);
  // a technician never sets the shop's money
  const t = await page(r, r.raju, "parts cost 50");
  assert.equal(t.card?.kind, "error");
  assert.equal((await detail(r)).job.cost, 200);
});

test("finding and work by voice land on the job", async () => {
  const r = await rig("");
  await page(r, r.meena, "finding: capacitor kharab");
  await page(r, r.meena, "खराबी: कैपेसिटर खराब");
  const d = await detail(r);
  const found = d.timeline.filter((u) => u.diagnosis && !u.deleted_at).map((u) => u.diagnosis);
  assert.ok(
    found.some((f) => /capacitor/i.test(f ?? "")),
    String(found),
  );
  assert.ok(
    found.some((f) => /कैपेसिटर/.test(f ?? "")),
    String(found),
  );
});

test("payment: 'payment mil gaya' in English, Hindi and Hinglish settles the job", async () => {
  for (const said of ["payment mil gaya", "पेमेंट मिल गया", "payment received"]) {
    const r = await rig();
    const out = await page(r, r.meena, said);
    assert.equal(out.card?.kind, "saved", said);
    const d = await detail(r);
    assert.deepEqual([d.job.paid, d.job.due_amount], [1000, 0], said);
  }
});

test("delete: held with a read-back, cancel keeps it, commit removes it, undo brings it back", async () => {
  for (const said of ["ye job hata do", "remove this job", "यह जॉब हटा दो", "delete this job"]) {
    const r = await rig();
    const held = await page(r, r.meena, said, { hold: "true" });
    assert.equal(held.intent, "remove_job", said);
    assert.ok(held.held, `${said}: held`);
    assert.match(held.reply?.en ?? "", /will be removed/);
    assert.doesNotMatch(held.reply?.en ?? "", /undo/);
    assert.equal(await exists(r), true, `${said}: nothing removed yet`);
    const cancelled = await post(r, `/api/held/${held.held?.id}/cancel`);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(await exists(r), true);
    const again = await page(r, r.meena, said, { hold: "true" });
    const done = await post(r, `/api/held/${again.held?.id}/commit`);
    assert.equal(done.status, "committed");
    assert.match(done.response?.reply?.en ?? "", /removed\. Say undo/);
    assert.equal(await exists(r), false, `${said}: removed`);
    const undone = await r.kit.say(r.meena, { text: "undo" });
    assert.match(undone.reply?.en ?? "", /back/i);
    assert.equal(await exists(r), true, `${said}: undo brings it back`);
  }
});

test("delete: 'haan' to the read-back removes it, 'hata do' takes it back", async () => {
  const r = await rig();
  await page(r, r.meena, "remove this job", { hold: "true" });
  await r.kit.say(r.meena, { text: "haan", hold: "true" });
  assert.equal(await exists(r), false);
  await r.kit.say(r.meena, { text: "hata do" });
  assert.equal(await exists(r), true);
});

test("delete by number and by customer, and never the wrong job when several fit", async () => {
  const r = await rig();
  for (const said of [
    `delete job ${r.number}`,
    `job ${r.number} delete karo`,
    `जॉब ${r.number} डिलीट करो`,
  ]) {
    const out = await r.kit.say(r.meena, { screen: "home", text: said });
    assert.equal(out.intent, "remove_job", said);
    assert.equal(await exists(r), false, said);
    await r.kit.say(r.meena, { text: "undo" });
    assert.equal(await exists(r), true, said);
  }
  // two jobs of one customer: "last" is the newest, no "last" asks
  const second = await r.kit.say(r.meena, {
    text: "naya job Gupta ji ki scooter, brake kharab",
    create: "true",
  });
  const newer = second.card?.kind === "saved" ? second.card.job : null;
  assert.ok(newer && newer.id !== r.id);
  const ask = await r.kit.say(r.meena, { screen: "home", text: "Gupta ji ka job delete karo" });
  assert.equal(ask.card?.kind, "question", ask.reply?.en);
  assert.equal(ask.card?.kind === "question" ? ask.card.choices.length : 0, 2);
  assert.ok((await exists(r)) && (await exists(r, newer.id)), "nothing removed when several fit");
  const last = await r.kit.say(r.meena, {
    screen: "home",
    text: "Gupta ji ka last job delete karo",
  });
  assert.equal(last.intent, "remove_job", last.reply?.en);
  assert.equal(await exists(r, newer.id), false, "the newest went");
  assert.equal(await exists(r), true, "the older stays");
});

test("a technician's delete is refused and the job stays", async () => {
  const r = await rig();
  const out = await page(r, r.raju, "ye job hata do");
  assert.equal(out.card?.kind, "error");
  assert.equal(await exists(r), true);
});

test("assign: 'job N Raju ko do', 'give this job to Raju', 'assign job N to Raju', Hindi", async () => {
  const cases: [string, boolean][] = [
    ["job {n} Raju ko do", false],
    ["give this job to Raju", true],
    ["assign job {n} to Raju", false],
    ["assign this job to Raju", true],
    ["जॉब {n} राजू को दो", false],
    ["इस जॉब को राजू को दे दो", true],
    ["Raju ko assign karo", true],
  ];
  for (const [tpl, onPage] of cases) {
    const r = await rig("");
    const said = tpl.replace("{n}", String(r.number));
    const out = onPage
      ? await page(r, r.meena, said)
      : await r.kit.say(r.meena, { screen: "home", text: said });
    assert.equal(out.intent, "schedule", `${said}: ${out.reply?.en}`);
    assert.equal((await detail(r)).job.assignee, "Raju", said);
    const mine = (
      JSON.parse(
        (
          await r.kit.app.inject({
            method: "GET",
            url: "/api/jobs?tab=mine",
            headers: auth(r.raju),
          })
        ).body,
      ).jobs as JobSummary[]
    ).some((j) => j.id === r.id);
    assert.ok(mine, `${said}: in Raju's list`);
  }
});

test("assign by voice: a technician cannot give a job to someone else", async () => {
  const r = await rig("");
  const out: SayResponse = await page(r, r.raju, "give this job to Meena");
  assert.equal(out.card?.kind, "error", out.reply?.en);
  assert.equal((await detail(r)).job.assignee, null);
});

test("solo: a customer with several jobs is asked about, one job is removed, and Imran may delete", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  await kit.say(t, { text: "Verma ji ka fan theek kiya, 500 liye" });
  const one = await kit.say(t, { screen: "home", text: "Verma ji ka job delete karo" });
  assert.equal(one.intent, "remove_job", one.reply?.en);
  assert.equal(one.card?.kind, "done");
  await kit.say(t, { text: "undo" });
  await kit.say(t, { text: "Verma ji ka alag job, cooler theek kiya, 300 liye" });
  const jobs = async () =>
    (
      JSON.parse(
        (await kit.app.inject({ method: "GET", url: "/api/jobs?q=Verma", headers: auth(t) })).body,
      ).jobs as JobSummary[]
    ).length;
  const before = await jobs();
  assert.ok(before >= 2);
  const ask = await kit.say(t, { screen: "home", text: "Verma ji ka job delete karo" });
  assert.equal(ask.card?.kind, "question", ask.reply?.en);
  assert.equal(await jobs(), before, "nothing removed when several fit");
  const last = await kit.say(t, { screen: "home", text: "Verma ji ka last job delete karo" });
  assert.equal(last.card?.kind, "done", last.reply?.en);
  assert.equal(await jobs(), before - 1);
});
