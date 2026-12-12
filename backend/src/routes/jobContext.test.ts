// Voice with a job open (screen "job" + job_id): every spoken edit lands on THAT job only. English, Hinglish, Hindi,
// Kannada, Bengali and Tamil, through the real route: corrections use the job's own figures as the reference, a spoken
// name of another customer saves nothing, no job or customer is made, roles and shops are kept, undo works.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { HeldResult, JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
const IMRAN = ["9000000001", "111111"] as const; // solo owner, another shop
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

type Rig = Awaited<ReturnType<typeof rig>>;
/** Job A (Gupta ji) is open on the page; job B (Bhatia ji) is another customer's, and must never move. */
async function rig(said = "chain badli, 500 baaki") {
  const kit: Kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const imran = await kit.login(...IMRAN);
  const idOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job.id : 0);
  const a = idOf(await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" }));
  const b = idOf(await kit.say(meena, { text: "naya job Bhatia ji ka fan, switch kharab" }));
  await kit.db.query(
    `UPDATE job SET assigned_to = (SELECT id FROM "user" WHERE phone = $1) WHERE id = $2`,
    [RAJU[0], a],
  );
  const page = (t: string, text: string, extra: Record<string, string> = {}, id = a) =>
    kit.say(t, { screen: "job", job_id: String(id), text, ...extra });
  if (said) await page(meena, said);
  await page(meena, "fan ke 300 baaki", {}, b);
  const detail = async (id = a, t = meena) =>
    JSON.parse(
      (await kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(t) })).body,
    ) as JobDetail;
  const figs = async (id = a) => {
    const d = await detail(id);
    return { total: d.job.total, paid: d.job.paid, cost: d.job.cost };
  };
  /** Every job but A, and the number of customers: what a sentence said on A must not change. */
  const rest = async () => ({
    jobs: await kit.db.query(
      "SELECT id, status, total, paid, assigned_to, due_date, deleted_at FROM job WHERE id <> $1 ORDER BY id",
      [a],
    ),
    updates: await kit.db.query(
      "SELECT count(*)::int AS n FROM job_update WHERE job_id <> $1 AND deleted_at IS NULL",
      [a],
    ),
    customers: await kit.db.query("SELECT count(*)::int AS n FROM customer"),
    items: await kit.db.query(
      "SELECT count(*)::int AS n FROM job_item WHERE job_id <> $1 AND deleted_at IS NULL",
      [a],
    ),
  });
  const undo = (t = meena) =>
    kit.app.inject({
      method: "POST",
      url: "/api/undo",
      headers: auth(t),
      payload: { client_id: `u-${Math.random()}` },
    });
  return { kit, meena, raju, imran, a, b, page, detail, figs, rest, undo };
}

async function saysOnA(r: Rig, text: string, extra: Record<string, string> = {}) {
  const before = await r.rest();
  const out = await r.page(r.meena, text, extra);
  assert.deepEqual(await r.rest(), before, `${text}: no other job, customer or item moved`);
  return out;
}

// ------------------------------------------------------------------ corrections: the old figure is the reference

const FIX_500_TO_100: [string, string][] = [
  ["hinglish", "nahi 500 nahi 100 hua tha"],
  ["english", "not 500 it was 100"],
  ["hindi", "नहीं 500 नहीं 100 हुआ था"],
  ["kannada", "ಇಲ್ಲ 500 ಅಲ್ಲ 100"],
  ["bengali", "না 500 না 100 হয়েছিল"],
  ["tamil", "இல்லை 500 இல்லை 100"],
];
for (const [lang, said] of FIX_500_TO_100)
  test(`correction (${lang}): "${said}" turns the bill 500 into 100 on the open job only`, async () => {
    const r = await rig();
    const out = await saysOnA(r, said);
    assert.equal(out.intent, "correct", out.reply?.en);
    assert.equal(out.card?.kind, "saved", out.reply?.en);
    assert.deepEqual(await r.figs(), { total: 100, paid: 0, cost: 0 });
    assert.deepEqual(await r.figs(r.b), { total: 300, paid: 0, cost: 0 }, "B untouched");
  });

test("correction: the money received, said with 'mile the', is corrected and the bill stays", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "1500 mile");
  const before = await r.figs();
  assert.equal(before.paid, 1500);
  const out = await saysOnA(r, "nahi 1500 nahi 1000 mile the");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(), { total: before.total, paid: 1000, cost: 0 });
});

test("correction: the old figure decides what is corrected: the received 1500, not the bill", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "1500 mile");
  const { total } = await r.figs();
  const out = await saysOnA(r, "nahi 1500 nahi 1000 hua tha");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  const after = await r.figs();
  assert.deepEqual([after.total, after.paid], [total, 1000]);
});

test("correction: a figure that fits the bill and the money received asks, and saves nothing", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "500 mile");
  const before = await r.figs();
  // the old 500 is the money received; the new 200 could be the bill or the received: the words say neither
  const out = await saysOnA(r, "nahi 700 nahi 200 hua tha");
  assert.equal(out.card?.kind, "question", out.reply?.en);
  assert.deepEqual(await r.figs(), before, "nothing saved until a choice is tapped");
  const choices = out.card?.kind === "question" ? out.card.choices : [];
  assert.ok(choices.length >= 2);
  assert.ok(
    choices.every((c) => c.job_id === r.a),
    "every choice is for the open job",
  );
  const received = choices.find((c) => /received/i.test(c.title));
  assert.ok(received);
  const tapped = await r.page(r.meena, received.text, { source: "choice" });
  assert.equal(tapped.card?.kind, "saved", tapped.reply?.en);
  assert.equal((await r.figs()).paid, 200);
});

test("correction: the old figure is the parts cost line, which is edited, not the bill", async () => {
  const r = await rig("chain badli, 1000 baaki");
  await r.page(r.meena, "battery 300 cost");
  const out = await saysOnA(r, "nahi 300 nahi 200");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  const d = await r.detail();
  assert.deepEqual([d.job.total, d.job.cost], [1000, 200]);
  assert.deepEqual(
    d.cost_items.map((i) => [i.description, i.amount]),
    [["battery", 200]],
  );
});

test("correction: 'kharcha' says it is the cost; no old figure sets the job's parts cost", async () => {
  const r = await rig("chain badli, 1000 baaki");
  const out = await saysOnA(r, "nahi 250 kharcha");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(), { total: 1000, paid: 0, cost: 250 });
});

test("correction then undo puts the old figure back", async () => {
  const r = await rig();
  await saysOnA(r, "nahi 500 nahi 100 hua tha");
  assert.equal((await r.figs()).total, 100);
  const res = await r.undo();
  assert.equal(res.statusCode, 200);
  assert.deepEqual(await r.figs(), { total: 500, paid: 0, cost: 0 });
});

test("a figure that is none of the job's is not applied to a job with several figures", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "battery 300 cost");
  await r.page(r.meena, "fuse 50 cost");
  const before = await r.figs();
  // 777 is nobody's figure and there are two parts: the speaker is told, nothing changes
  const out = await saysOnA(r, "nahi 777 nahi 100 kharcha tha");
  assert.notEqual(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(), before);
});

// ------------------------------------------------------------------ money received, promise, parts

test("'Got 1500' marks 1500 received on the open job, none on B", async () => {
  const r = await rig("chain badli, 3000 baaki");
  const out = await saysOnA(r, "Got 1500");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(), { total: 3000, paid: 1500, cost: 0 });
});

test("received in Hindi and Hinglish: '1500 मिल गए', '1500 mil gaye'", async () => {
  for (const said of ["1500 मिल गए", "1500 mil gaye"]) {
    const r = await rig("chain badli, 3000 baaki");
    const out = await saysOnA(r, said);
    assert.equal(out.card?.kind, "saved", `${said}: ${out.reply?.en}`);
    assert.equal((await r.figs()).paid, 1500, said);
  }
});

test("'Kal shaam tak dena hai' sets the promise date on the open job only", async () => {
  const r = await rig("chain badli, 3000 baaki");
  const out = await saysOnA(r, "Kal shaam tak dena hai");
  assert.equal(out.intent, "schedule", out.reply?.en);
  assert.equal(out.card?.kind, "saved");
  const d = await r.detail();
  assert.ok(d.job.due, "A has a promise date");
  const b = await r.detail(r.b);
  assert.equal(b.job.due, null);
});

const PARTS: [string, string][] = [
  ["english", "battery 800 cost"],
  ["hinglish", "battery ka kharcha 800"],
  ["english add", "add part battery 800"],
  ["hindi", "बैटरी का खर्चा 800"],
  ["kannada", "ಬ್ಯಾಟರಿ ಖರ್ಚು 800"],
  ["bengali", "ব্যাটারি খরচ 800"],
  ["tamil", "பேட்டரி செலவு 800"],
];
for (const [lang, said] of PARTS)
  test(`part (${lang}): "${said}" adds a cost line to the open job, never to the bill`, async () => {
    const r = await rig("chain badli, 3000 baaki");
    const out = await saysOnA(r, said);
    assert.equal(out.card?.kind, "saved", out.reply?.en);
    assert.deepEqual(await r.figs(), { total: 3000, paid: 0, cost: 800 });
    const d = await r.detail();
    assert.equal(d.cost_items.length, 1);
    assert.equal(d.cost_items[0]?.amount, 800);
    assert.equal((await r.figs(r.b)).cost, 0);
  });

test("a part is undone with the undo button, and a second part adds, not replaces", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "battery 800 cost");
  await r.page(r.meena, "fuse 50 cost");
  assert.equal((await r.figs()).cost, 850);
  await r.undo();
  assert.equal((await r.figs()).cost, 800);
});

test("a part far above the bill carries the soft cost check, and is still saved", async () => {
  const r = await rig("chain badli, 1000 baaki");
  const out = await saysOnA(r, "inverter 3000 cost");
  assert.equal(out.card?.kind, "saved");
  assert.ok(
    out.receipt?.warnings.some((w) => w.code === "money_check"),
    JSON.stringify(out.receipt?.warnings),
  );
  assert.equal((await r.figs()).cost, 3000);
});

test("a technician's part is refused: no cost line, no charge", async () => {
  const r = await rig("chain badli, 1000 baaki");
  const before = await r.figs();
  const out = await r.page(r.raju, "battery 800 cost");
  assert.equal(out.card?.kind, "error", out.reply?.en);
  assert.deepEqual(await r.figs(), before);
  assert.equal((await r.detail()).cost_items.length, 0);
});

// ------------------------------------------------------------------ never another job, never a new one

test("naming another customer while a job is open saves nothing and makes nothing", async () => {
  const r = await rig("chain badli, 3000 baaki");
  const before = await r.figs();
  for (const said of [
    "Bhatia ji ka 700 mila",
    "Verma ji ka 100 mila",
    "Bhatia ji ke job par battery 800 cost",
    "Reddy ji ki Baleno, oil leak hai",
  ]) {
    const out = await saysOnA(r, said);
    assert.notEqual(out.card?.kind, "saved", `${said}: ${out.reply?.en}`);
    assert.deepEqual(await r.figs(), before, said);
  }
  assert.deepEqual(await r.figs(r.b), { total: 300, paid: 0, cost: 0 });
});

test("a name spelled differently from the open job's customer never joins two customers", async () => {
  const r = await rig("chain badli, 3000 baaki");
  const customers = (await r.rest()).customers;
  for (const said of ["Guptaa jee ka 100 mila", "Bhatiya ji ka 100 mila", "Bhatiaji ka 100 mila"]) {
    const out = await r.page(r.meena, said);
    assert.notEqual(out.card?.kind, "saved", said);
    assert.deepEqual((await r.rest()).customers, customers, `${said}: no customer made`);
    assert.deepEqual(await r.figs(r.b), { total: 300, paid: 0, cost: 0 }, `${said}: B untouched`);
  }
});

test("a job number of another job is not the open job's", async () => {
  const r = await rig("chain badli, 3000 baaki");
  const bn = (await r.detail(r.b)).job.number;
  const out = await saysOnA(r, `job ${bn} pe 200 mile`);
  assert.notEqual(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(r.b), { total: 300, paid: 0, cost: 0 });
});

test("an unknown customer on an open job is asked about; only a tap makes the job", async () => {
  const r = await rig();
  const jobs = async () =>
    ((await r.kit.db.query("SELECT count(*)::int AS n FROM job")) as { n: number }[])[0]?.n;
  const before = await jobs();
  const out = await r.page(r.meena, "Reddy ji ki Baleno, oil leak hai");
  assert.equal(out.card?.kind, "question", out.reply?.en);
  assert.equal(await jobs(), before);
  assert.deepEqual(await r.figs(), { total: 500, paid: 0, cost: 0 });
});

test("'sab theek hai' on an open job confirms that job only", async () => {
  const r = await rig("chain badli, 500 baaki");
  await r.page(r.meena, "kaam ho gaya");
  await r.page(r.meena, "kaam ho gaya", {}, r.b);
  const confirmed = async (id: number) =>
    (await r.kit.db.query("SELECT confirmed_at FROM job WHERE id = $1", [id]))[0] as {
      confirmed_at: string | null;
    };
  assert.equal((await confirmed(r.b)).confirmed_at, null);
  const out = await r.page(r.meena, "sab theek hai");
  assert.equal(out.card?.kind, "done", out.reply?.en);
  assert.ok((await confirmed(r.a)).confirmed_at, "A confirmed");
  assert.equal((await confirmed(r.b)).confirmed_at, null, "B not");
});

// ------------------------------------------------------------------ shops, roles, once, hold, language

test("another shop's job as context is a 404 and nothing moves", async () => {
  const r = await rig();
  const theirs = (await r.kit.db.query(
    `SELECT j.id FROM job j JOIN shop s ON s.id = j.shop_id JOIN "user" u ON u.shop_id = s.id WHERE u.phone = $1 LIMIT 1`,
    [IMRAN[0]],
  )) as { id: number }[];
  assert.ok(theirs[0]);
  const before = await r.kit.db.query("SELECT id, total, paid FROM job ORDER BY id");
  const res = await r.kit.sayRaw(r.meena, {
    screen: "job",
    job_id: String(theirs[0].id),
    text: "nahi 500 nahi 100 hua tha",
  });
  assert.equal(res.status, 404);
  assert.deepEqual(await r.kit.db.query("SELECT id, total, paid FROM job ORDER BY id"), before);
  // and Imran may not name Meena's job either
  const back = await r.kit.sayRaw(r.imran, {
    screen: "job",
    job_id: String(r.a),
    text: "battery 800 cost",
  });
  assert.equal(back.status, 404);
  assert.equal((await r.figs()).cost, 0);
});

test("a technician cannot correct, receive or cost money by voice, but may say the finding", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "1000 mile");
  const before = await r.figs();
  for (const said of [
    "nahi 3000 nahi 100 hua tha",
    "nahi 1000 nahi 50 mile the",
    "battery 800 cost",
  ]) {
    await r.page(r.raju, said);
    assert.deepEqual(await r.figs(), before, said);
  }
  const ok = await r.page(r.raju, "finding: belt dheela");
  assert.equal(ok.card?.kind, "saved", ok.reply?.en);
});

test("the same client_id applies a spoken correction once", async () => {
  const r = await rig();
  const fields = {
    screen: "job",
    job_id: String(r.a),
    text: "nahi 500 nahi 100 hua tha",
    client_id: "jc-replay",
  };
  const first = await r.kit.say(r.meena, fields);
  const again = await r.kit.say(r.meena, fields);
  assert.equal(again.card?.kind, first.card?.kind);
  assert.equal((await r.figs()).total, 100);
  assert.equal((await r.detail()).changes.length, 1, "one change in the log");
});

test("held then committed: the correction waits for the read-back, a cancel changes nothing", async () => {
  const r = await rig();
  const held = await r.page(r.meena, "nahi 500 nahi 100 hua tha", { hold: "true" });
  assert.ok(held.held, held.reply?.en);
  assert.equal((await r.figs()).total, 500, "nothing saved while held");
  const cancel = JSON.parse(
    (
      await r.kit.app.inject({
        method: "POST",
        url: `/api/held/${held.held?.id}/cancel`,
        headers: auth(r.meena),
      })
    ).body,
  ) as HeldResult;
  assert.equal(cancel.status, "cancelled");
  assert.equal((await r.figs()).total, 500);
  const again = await r.page(r.meena, "nahi 500 nahi 100 hua tha", { hold: "true" });
  const done = JSON.parse(
    (
      await r.kit.app.inject({
        method: "POST",
        url: `/api/held/${again.held?.id}/commit`,
        headers: auth(r.meena),
      })
    ).body,
  ) as HeldResult;
  assert.equal(done.status, "committed");
  assert.equal((await r.figs()).total, 100);
  assert.deepEqual((await r.figs(r.b)).total, 300);
});

test("the language the speaker used is kept on the update", async () => {
  const r = await rig("chain badli, 3000 baaki");
  await r.page(r.meena, "ಬ್ಯಾಟರಿ ಖರ್ಚು 800", { lang: "kn" });
  const rows = await r.kit.db.query<{ lang: string | null; source: string }>(
    "SELECT lang, source FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL",
    [r.a],
  );
  assert.deepEqual(rows, [{ lang: "kn", source: "typed" }]);
});

test("a sentence the readers do not know still goes through the general rules on the open job", async () => {
  const r = await rig("");
  const out = await r.page(r.meena, "chain badli, 900 baaki");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.figs(), { total: 900, paid: 0, cost: 0 });
});

// ------------------------------------------------------------------ the remaining payment said on the open job

const RATHI_DECK =
  "Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile.";
const RATHI_DECK_DEVA =
  "राठी जी के यहां फैन बदला पार्ट्स 700 एमसीबी लगाया पार्ट्स 300 3000 का बिल 1500 मिले";

/** Rathi ji's job (bill 3000, 1500 received, parts 700 + 300) is open in the shop `login`; Sharma ji has another. */
async function rathi(login: readonly [string, string] = IMRAN, deck = RATHI_DECK) {
  const kit: Kit = await makeKit();
  const t = await kit.login(...login);
  const idOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job.id : 0);
  const team = login === MEENA;
  const job = idOf(
    await kit.say(t, { text: team ? "naya job Rathi ji ka fan, switch kharab" : deck }),
  );
  const other = idOf(
    await kit.say(t, {
      text: team
        ? "naya job Gupta ji ki scooter, chain loose"
        : "Sharma ji ka fan badla, 800 baaki",
    }),
  );
  if (team) {
    await kit.say(t, { screen: "job", job_id: String(job), text: "fan badla, 3000 baaki" });
    await kit.say(t, { screen: "job", job_id: String(job), text: "1500 mile" });
  }
  assert.ok(job > 0 && other > 0 && job !== other);
  const detail = async (id = job) =>
    JSON.parse(
      (await kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(t) })).body,
    ) as JobDetail;
  const state = async (id = job) => {
    const d = await detail(id);
    return {
      total: d.job.total,
      paid: d.job.paid,
      due: d.job.due_amount,
      cost: d.job.cost,
      costs: d.cost_items.map((c) => [c.description, c.amount]),
    };
  };
  const counts = async () => ({
    jobs: (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM job"))[0]?.n,
    customers: (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM customer"))[0]?.n,
    others: await kit.db.query("SELECT id, total, paid FROM job WHERE id <> $1 ORDER BY id", [job]),
  });
  const say = (text: string, extra: Record<string, string> = {}, id = job) =>
    kit.say(t, { screen: "job", job_id: String(id), text, ...extra });
  const undo = () =>
    kit.app.inject({
      method: "POST",
      url: "/api/undo",
      headers: auth(t),
      payload: { client_id: `u-${Math.random()}` },
    });
  return { kit, t, job, other, detail, state, counts, say, undo };
}

const BEFORE = { total: 3000, paid: 1500, due: 1500, cost: 1000 };
const PAID = { total: 3000, paid: 3000, due: 0, cost: 1000 };

test("setup: the Rathi job reads as the deck says", async () => {
  const r = await rathi();
  const s = await r.state();
  assert.deepEqual({ total: s.total, paid: s.paid, due: s.due, cost: s.cost }, BEFORE);
  assert.deepEqual(s.costs.map((c) => c[1]).sort(), [300, 700]);
});

const REMAINING: [string, string, string][] = [
  ["latin", RATHI_DECK, "Rathi ji ne bache 1500 bhi de diye MCB ke"],
  ["devanagari", RATHI_DECK_DEVA, "राठी जी ने बचे 1500 भी दे दिए एमसीबी के"],
  ["baki ke, no name", RATHI_DECK, "baki ke 1500 bhi de diye"],
  ["baki ke, name last", RATHI_DECK, "baki ke 1500 bhi de diye Rathi ji ne"],
  ["number in words", RATHI_DECK, "Rathi ji ne bache pandrah sau bhi de diye MCB ke"],
  ["number in words, no name", RATHI_DECK, "bache pandrah sau de diye"],
  ["devanagari, no name", RATHI_DECK_DEVA, "बाकी के 1500 भी दे दिए"],
];
for (const [label, deck, said] of REMAINING)
  for (const hold of [false, true])
    test(`remaining payment (${label}${hold ? ", held" : ""}): "${said}" pays the open job, makes nothing`, async () => {
      const r = await rathi(IMRAN, deck);
      const before = await r.counts();
      const costs = (await r.state()).costs;
      const out = await r.say(said, hold ? { hold: "true" } : {});
      if (hold) {
        assert.ok(out.held, out.reply?.en);
        assert.equal((await r.state()).paid, 1500, "nothing saved while held");
        const done = JSON.parse(
          (
            await r.kit.app.inject({
              method: "POST",
              url: `/api/held/${out.held?.id}/commit`,
              headers: auth(r.t),
            })
          ).body,
        ) as HeldResult;
        assert.equal(done.status, "committed");
      } else assert.equal(out.card?.kind, "saved", out.reply?.en);
      const s = await r.state();
      assert.deepEqual({ total: s.total, paid: s.paid, due: s.due, cost: s.cost }, PAID, said);
      assert.deepEqual(s.costs, costs, "the cost lines are unchanged (MCB stays 300)");
      assert.deepEqual(await r.counts(), before, "no second job or customer");
    });

test("remaining payment: the same client_id adds nothing the second time", async () => {
  const r = await rathi();
  const fields = { client_id: "rathi-replay" };
  const first = await r.say("Rathi ji ne bache 1500 bhi de diye MCB ke", fields);
  assert.equal(first.card?.kind, "saved", first.reply?.en);
  const rows = async () =>
    (
      await r.kit.db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM job_update WHERE job_id = $1 AND deleted_at IS NULL",
        [r.job],
      )
    )[0]?.n;
  const n = await rows();
  await r.say("Rathi ji ne bache 1500 bhi de diye MCB ke", fields);
  assert.equal(await rows(), n);
  const s = await r.state();
  assert.deepEqual({ total: s.total, paid: s.paid, due: s.due, cost: s.cost }, PAID);
});

test("remaining payment: undo puts the money received back to 1500", async () => {
  const r = await rathi();
  await r.say("Rathi ji ne bache 1500 bhi de diye MCB ke");
  assert.equal((await r.state()).paid, 3000);
  await r.undo();
  const s = await r.state();
  assert.deepEqual({ total: s.total, paid: s.paid, due: s.due, cost: s.cost }, BEFORE);
});

test("remaining payment: the read-back says received and due, and each figure once", async () => {
  const r = await rathi();
  const out = await r.say("Rathi ji ne bache 1500 bhi de diye MCB ke", { hold: "true" });
  const en = out.reply?.en ?? "";
  assert.match(en, /₹1,500 received, ₹0 due/);
  assert.doesNotMatch(en, /advance/);
});

// NEW-03: more than what is due, or a name that is not the open job's

test("remaining payment above the due is asked about, not added (a slipped zero)", async () => {
  const r = await rathi();
  const before = await r.counts();
  const payments = () =>
    r.kit.db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'payment' AND deleted_at IS NULL",
      [r.job],
    );
  const rows0 = await payments();
  const out = await r.say("Rathi ji ne bache 15000 de diye");
  assert.equal(out.card?.kind, "question", out.reply?.en);
  const s = await r.state();
  assert.deepEqual(
    { total: s.total, paid: s.paid, due: s.due },
    { total: 3000, paid: 1500, due: 1500 },
  );
  assert.deepEqual(await r.counts(), before);
  assert.deepEqual(await payments(), rows0, "no payment row was inserted");
});

test("remaining payment above the due, held: nothing is saved either", async () => {
  const r = await rathi();
  const out = await r.say("bache 2000 de diye", { hold: "true" });
  assert.notEqual(out.card?.kind, "saved", out.reply?.en);
  assert.equal((await r.state()).paid, 1500);
});

test("remaining payment that exactly clears the due is not asked about", async () => {
  const r = await rathi();
  const out = await r.say("bache 1500 de diye");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.equal((await r.state()).paid, 3000);
});

for (const [label, said] of [
  ["a second customer's name", "Sharma ji ne bache 500 de diye"],
  ["an unknown name", "Verma ji ne bache 500 de diye"],
] as const)
  test(`remaining payment naming ${label} does not credit the open job`, async () => {
    const r = await rathi();
    const before = await r.counts();
    const out = await r.say(said);
    assert.notEqual(out.card?.kind, "saved", `${said}: ${out.reply?.en}`);
    const s = await r.state();
    assert.deepEqual({ total: s.total, paid: s.paid }, { total: 3000, paid: 1500 }, said);
    assert.deepEqual(await r.counts(), before, `${said}: nothing moved`);
  });

test("remaining payment naming a customer with two jobs does not credit the open job (team shop)", async () => {
  const r = await rathi(MEENA);
  await r.kit.say(r.t, { text: "naya job Bhatia ji ka fan, switch kharab" });
  await r.kit.say(r.t, { text: "naya job Bhatia ji ka cooler, pump kharab" });
  const before = await r.counts();
  const state = await r.state();
  const out = await r.say("Bhatia ji ne bache 500 de diye");
  assert.notEqual(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.state(), state);
  assert.deepEqual(await r.counts(), before);
});

test("an unknown name in a team shop does not credit the open job", async () => {
  const r = await rathi(MEENA);
  const before = await r.counts();
  const state = await r.state();
  const out = await r.say("Verma ji ne bache 500 de diye");
  assert.notEqual(out.card?.kind, "saved", out.reply?.en);
  assert.deepEqual(await r.state(), state);
  assert.deepEqual(await r.counts(), before);
});

// NEW-04: a payment that clears the whole bill is not an advance

test("a remaining payment equal to the whole bill reads as received, not as an advance", async () => {
  const r = await rathi(IMRAN, "Rathi ji ka fan badla, 1500 ka bill");
  assert.deepEqual((({ total, paid }) => ({ total, paid }))(await r.state()), {
    total: 1500,
    paid: 0,
  });
  const out = await r.say("bache 1500 de diye");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  const en = out.reply?.en ?? "";
  assert.match(en, /₹1,500 received, ₹0 due/);
  assert.doesNotMatch(en, /advance/);
});

test("an advance on a job with no bill is still read as an advance", async () => {
  const r = await rathi(IMRAN, "Rathi ji ka fan kharab, 500 advance mile");
  const out = await r.say("bache 200 de diye");
  assert.equal(out.card?.kind, "saved", out.reply?.en);
  assert.match(out.reply?.en ?? "", /advance received/);
});

// The over-due question is asked wherever the sentence is said, and its tapped choice works from any screen

test("remaining payment above the due, said with no job open, asks and inserts nothing; the tap keeps or raises", async () => {
  const r = await rathi();
  const payments = () =>
    r.kit.db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'payment' AND deleted_at IS NULL",
      [r.job],
    );
  const rows0 = await payments();
  const out = await r.kit.say(r.t, { text: "Rathi ji ne bache 15000 de diye" });
  assert.equal(out.card?.kind, "question", out.reply?.en);
  assert.deepEqual(await payments(), rows0, "no payment row was inserted");
  assert.equal((await r.state()).paid, 1500);
  const choices = out.card?.kind === "question" ? out.card.choices : [];
  const keep = choices.find((c) => c.text === "keep bill and received");
  const raise = choices.find((c) => c.text.startsWith("raise bill and received to"));
  assert.ok(keep && raise, "both choices are offered");
  assert.equal(keep.job_id, r.job);
  // the tap arrives with the job id and source "choice", on any screen
  const kept = await r.kit.say(r.t, {
    source: "choice",
    job_id: String(keep.job_id),
    text: keep.text,
  });
  assert.notEqual(kept.card?.kind, "question", kept.reply?.en);
  const s1 = await r.state();
  assert.equal(s1.total, 3000, "keeping leaves the bill");
  const raised = await r.kit.say(r.t, {
    source: "choice",
    job_id: String(raise.job_id),
    text: raise.text,
  });
  assert.notEqual(raised.card?.kind, "question", raised.reply?.en);
  const s2 = await r.state();
  assert.equal(s2.total, 16500, "raising makes the bill what was received");
  assert.equal(s2.paid, 16500);
});
