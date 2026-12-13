// Voice updates are exact (12 Dec 2026): a named customer's money sentence sets, adds to, or pays on the job they
// already have, never a second job; a bare figure is asked about; "nahi 200 nahi 300 liye, 400 parts ke the" sets the
// bill and the parts cost together. Rane ji's open job (₹7,500, ₹2,000 received, no cost) is the seed's.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { type Auth, sessionIdOf } from "../routes/auth.ts";
import { closeTestDb, makeKit } from "../testkit.ts";
import { claim, runSentence, type SayInput } from "./pipeline.ts";

after(closeTestDb);

let seq = 0;
async function world() {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const sid = sessionIdOf(token);
  const row = (
    await kit.db.query<{ user_id: number; shop_id: number; role: Auth["role"] }>(
      `SELECT s.user_id, u.shop_id, u.role FROM session s JOIN "user" u ON u.id = s.user_id WHERE s.id = $1`,
      [sid],
    )
  )[0];
  assert.ok(row);
  const auth = { sessionId: sid, userId: row.user_id, shopId: row.shop_id, role: row.role };
  const deps = { db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch };
  // a read-back (hold): what the sentence would do, nothing saved
  const preview = async (text: string, page: number | null = null): Promise<SayResponse> => {
    const input: SayInput = {
      text,
      screen: page ? "job" : "jobs",
      source: "voice",
      jobId: page,
      create: false,
      clientId: `c${++seq}`,
      claimedAt: "",
    };
    const c = await claim(kit.db, sid, input.clientId, auth.userId, deps.now());
    assert.equal(c.state, "run");
    return runSentence(
      { ...input, claimedAt: c.token },
      auth,
      deps,
      null,
      undefined,
      undefined,
      true,
    );
  };
  const rane = Number(
    (
      await kit.db.query<{ id: number }>(
        `SELECT j.id FROM job j JOIN customer c ON c.id = j.customer_id WHERE c.name = 'Rane ji'`,
      )
    )[0]?.id,
  );
  return { kit, token, preview, rane };
}

const saved = (r: SayResponse) => (r.card?.kind === "saved" ? r.card : null);
const jobOf = (r: SayResponse) => saved(r)?.job;
type W = Awaited<ReturnType<typeof world>>;

// [text, expected]: SET n (bill n), ADD n (bill 7500 + n), PAY, COST n, SETCOST b n (bill and cost), ASK, NEW
const ROWS: [string, string][] = [
  ["Rane ji ka amount 2000", "SET 2000"],
  ["Rane ji ka bill 2000 kar do", "SET 2000"],
  ["Rane ji ka total 2000 hai", "SET 2000"],
  ["Rane ji ka amount 2000 kar do", "SET 2000"],
  ["Rane ji ka bill 2000 tha", "SET 2000"],
  ["Rane ji ke 2000 hue", "SET 2000"],
  ["Rane ji ka bill 2000 rakho", "SET 2000"],
  ["Rane ji ka total 2000 likho", "SET 2000"],
  ["Rane ji ka bill 2000 hona chahiye", "SET 2000"],
  ["Rane ji ka amount 2000 hai", "SET 2000"],
  ["Rane ji ka kul 2000", "SET 2000"],
  ["Rane ji ka bill do hazaar kar do", "SET 2000"],
  ["Rane ji ka 7500 nahi 2000", "SET 2000"],
  ["Rane ji ka amount galat hai, 2000 hai", "SET 2000"],
  ["Rane ji ka bill 2000 karna hai", "SET 2000"],
  ["set Rane ji amount to 2000", "SET 2000"],
  ["change Rane ji bill to 2000", "SET 2000"],
  ["Rane ji total amount 2000", "SET 2000"],
  ["Rane ji ka bill banao 2000 ka", "SET 2000"],
  ["Rane ji ka rate 2000 hai", "SET 2000"],
  ["Rane ji ke kaam ka 2000 hua", "SET 2000"],
  ["Rane ji ka amount 2000 kardo", "SET 2000"],
  ["Rane ji ka bill 2000 kar dijiye", "SET 2000"],
  ["Rane ji ka 2000 kar do", "SET 2000"],
  ["राणे जी का बिल 2000 कर दो", "SET 2000"],
  ["राणे जी का अमाउंट 2000 है", "SET 2000"],
  ["राणे जी के 2000 हुए", "SET 2000"],
  ["राणे जी का 7500 नहीं 2000", "SET 2000"],
  ["Rane ji ka 500 aur jod do", "ADD 500"],
  ["Rane ji ke bill mein 500 add kar do", "ADD 500"],
  ["Rane ji ka 500 extra lagao", "ADD 500"],
  ["Rane ji ke upar se 500 aur", "ADD 500"],
  ["Rane ji ka bill 500 badha do", "ADD 500"],
  ["Rane ji ke 500 plus kar do", "ADD 500"],
  ["add 500 more to Rane ji bill", "ADD 500"],
  ["राणे जी के बिल में 500 और जोड़ दो", "ADD 500"],
  // new work with its own price: added to the open job (policy: never a second job while one is open)
  ["Rane ji ka switch bhi badla 500", "ADD 500"],
  ["Rane ji ke yahan fan bhi lagaya 500 aur", "ADD 500"],
  ["Rane ji ke yahan wiring ki 800 liye", "ADD 800"],
  // received: a payment on the job
  ["Rane ji ke 500 aur mile", "PAY 500"],
  ["Rane ji se 500 mile", "PAY 500"],
  ["Rane ji ne 2000 de diye", "PAY 2000"],
  ["Rane ji ka payment 2000 aa gaya", "PAY 2000"],
  ["Rane ji ke 1000 baaki the woh mil gaye", "PAY 1000"],
  ["Rane ji ne 500 advance diya", "PAY 500"],
  ["Rane ji se 500 aur liye", "PAY 500"],
  ["Rane ji ka poora paisa mil gaya", "PAY 5500"],
  ["राणे जी से 500 मिले", "PAY 500"],
  // the parts cost
  ["Rane ji ka baaki 3000 mil gaya", "PAY 3000"],
  ["Rane ji ka purana paisa mil gaya, 1000", "PAY 1000"],
  ["Rane ji ke 7500 mein se 1000 mil gaye", "PAY 1000"],
  ["Rane ji paid another 1500", "PAY 1500"],
  ["Rane ji paid 500 towards the old bill", "PAY 500"],
  ["Rane ji ka wiring ka saman 4000 ka aaya", "COST 4000"],
  ["Rane ji's parts cost was 3000", "COST 3000"],
  ["Rane ji ka parts 400 the", "COST 400"],
  ["Rane ji ka cost 800 kar do", "COST 800"],
  ["Rane ji ka parts cost 800 hai", "COST 800"],
  ["Rane ji ka saman 800 ka tha", "COST 800"],
  ["Rane ji ka kharcha 800 hua", "COST 800"],
  ["Rane ji ke parts 400 nahi 800 the", "COST 800"],
  ["Rane ji ka parts ka kharcha 800 kar do", "COST 800"],
  ["Rane ji parts cost 800", "COST 800"],
  ["Rane ji ka 200 ka saman aur laga", "COST 200"],
  ["Rane ji ke parts mein 200 aur jodo", "COST 200"],
  ["राणे जी के पार्ट्स 400 थे", "COST 400"],
  // the bill and the cost together
  ["Rane ji ka bill 3000 kar do, parts 800 the", "SETCOST 3000 800"],
  ["Rane ji ka 7500 nahi 3000 liye, 400 parts ke the", "SETCOST 3000 400"],
  // a figure alone is asked about, never guessed
  ["Rane ji 2000", "ASK"],
  ["Rane ji ka 2000", "ASK"],
  ["Rane ji ke 2000", "ASK"],
  ["Rane ji ka paisa 2000", "ASK"],
  ["Rane ji ka hisaab 2000", "ASK"],
  ["Rane ji 500 aur", "ASK"],
  ["राणे जी 2000", "ASK"],
];

function check(text: string, want: string, r: SayResponse, rane: number) {
  const [kind, a, b] = want.split(" ");
  const c = saved(r);
  const job = jobOf(r);
  const say = `${text}: ${r.reply?.en}`;
  if (kind === "ASK") {
    assert.equal(r.card?.kind, "question", say);
    const choices = r.card?.kind === "question" ? r.card.choices : [];
    assert.equal(choices.length, 2, say);
    assert.ok(
      choices.every((x) => x.job_id === rane && x.says?.length),
      say,
    );
    return;
  }
  assert.ok(c, say);
  if (kind === "NEW") {
    assert.equal(c.is_new, true, say);
    assert.notEqual(job?.id, rane, say);
    return;
  }
  assert.equal(c.is_new, false, say);
  assert.equal(job?.id, rane, say);
  if (kind === "SET") assert.equal(job?.total, Number(a), say);
  if (kind === "ADD") assert.equal(job?.total, 7500 + Number(a), say);
  if (kind === "COST") {
    assert.equal(job?.cost, Number(a), say);
    assert.equal(job?.total, 7500, say);
  }
  if (kind === "SETCOST") assert.deepEqual([job?.total, job?.cost], [Number(a), Number(b)], say);
  if (kind === "PAY") {
    assert.equal(job?.total, 7500, say);
    assert.equal(job?.paid, 2000 + Number(a), say);
  }
}

test("a named customer's money sentence lands on the job they have (the whole corpus)", async () => {
  const w = await world();
  const failed: string[] = [];
  for (const [text, want] of ROWS) {
    try {
      check(text, want, await w.preview(text), w.rane);
    } catch (e) {
      failed.push(`${text} [${want}] ${(e as Error).message.split("\n")[0]}`);
    }
  }
  assert.deepEqual(failed, []);
});

const total = async (w: W) =>
  Number(
    (await w.kit.db.query<{ t: number }>("SELECT total AS t FROM job WHERE id = $1", [w.rane]))[0]
      ?.t,
  );
const costOf = async (w: W) =>
  Number(
    (
      await w.kit.db.query<{ n: string }>(
        "SELECT coalesce(sum(amount), 0) AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL",
        [w.rane],
      )
    )[0]?.n,
  );
const jobCount = async (w: W) => (await w.kit.db.query("SELECT 1 FROM job")).length;
const say = (w: W, text: string, more: Record<string, string> = {}) =>
  w.kit.say(w.token, { text, source: "voice", ...more });

test("a set bill is saved on the old job, once, and one undo puts it back", async () => {
  const w = await world();
  const jobs = await jobCount(w);
  const r = await say(w, "Rane ji ka amount 2000");
  assert.equal(await total(w), 2000);
  assert.equal(await jobCount(w), jobs, "no new job");
  assert.match(r.reply?.en ?? "", /7,500/);
  assert.match(r.reply?.en ?? "", /2,000/);
  assert.equal((await say(w, "undo")).intent, "undo");
  assert.equal(await total(w), 7500);
});

test("an added bill adds, and one undo takes it back", async () => {
  const w = await world();
  await say(w, "Rane ji ka 500 aur jod do");
  assert.equal(await total(w), 8000);
  await say(w, "undo");
  assert.equal(await total(w), 7500);
});

test("bill and parts cost said together are one correction with one undo", async () => {
  const w = await world();
  await say(w, "Rane ji ka 7500 nahi 3000 liye, 400 parts ke the");
  assert.deepEqual([await total(w), await costOf(w)], [3000, 400]);
  await say(w, "undo");
  assert.deepEqual([await total(w), await costOf(w)], [7500, 0]);
  // a cost already there is replaced, not added to
  await say(w, "Rane ji ka parts 100 the");
  await say(w, "Rane ji ka bill 3000 kar do, parts 800 the");
  assert.deepEqual([await total(w), await costOf(w)], [3000, 800]);
  await say(w, "undo");
  assert.deepEqual([await total(w), await costOf(w)], [7500, 100]);
});

test("a held read-back corrected by voice: 'nahi nahi 200 nahi 300 liye, 400 parts ke the' sets both", async () => {
  const w = await world();
  const draft = "Mehta ji ke yahan motor theek kiya 200 rupaye liye";
  const first = await say(w, draft, { hold: "true" });
  assert.ok(first.held);
  const fix = await say(w, "nahi nahi 200 nahi 300 liye, 400 parts ke the", { hold: "true" });
  assert.equal(fix.card?.kind, "saved", fix.reply?.en);
  const job = jobOf(fix);
  assert.deepEqual([job?.total, job?.cost], [300, 400]);
  const held = fix.held;
  if (held)
    await w.kit.app.inject({
      method: "POST",
      url: `/api/held/${held.id}/commit`,
      headers: { authorization: `Bearer ${w.token}` },
    });
  const mehta = (
    await w.kit.db.query<{ id: number; total: number }>(
      `SELECT j.id, j.total FROM job j JOIN customer c ON c.id = j.customer_id WHERE c.name = 'Mehta ji' ORDER BY j.id DESC`,
    )
  )[0];
  assert.equal(mehta?.total, 300);
  const cost = (
    await w.kit.db.query<{ n: string }>(
      "SELECT coalesce(sum(amount), 0) AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL",
      [mehta?.id],
    )
  )[0]?.n;
  assert.equal(Number(cost), 400);
  await say(w, "undo");
  assert.equal(
    (await w.kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [mehta?.id]))[0]
      ?.total,
    200,
  );
});

test("a saved last change corrected with the same words, and 'parts 400 the' alone reaches the last job", async () => {
  const w = await world();
  await say(w, "Mehta ji ke yahan motor theek kiya 200 rupaye liye");
  await say(w, "nahi nahi 200 nahi 300 liye, 400 parts ke the");
  const row = async () =>
    (
      await w.kit.db.query<{ id: number; total: number }>(
        `SELECT j.id, j.total FROM job j JOIN customer c ON c.id = j.customer_id WHERE c.name = 'Mehta ji' ORDER BY j.id DESC`,
      )
    )[0];
  const costOfJob = async (id: number | undefined) =>
    Number(
      (
        await w.kit.db.query<{ n: string }>(
          "SELECT coalesce(sum(amount), 0) AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL",
          [id],
        )
      )[0]?.n,
    );
  let m = await row();
  assert.deepEqual([m?.total, await costOfJob(m?.id)], [300, 400]);
  await say(w, "parts 250 the");
  m = await row();
  assert.deepEqual([m?.total, await costOfJob(m?.id)], [300, 250]);
});

test("a spoken 'set' or 'jodo' answers the question, and the figure is set or added", async () => {
  const w = await world();
  const q = await say(w, "Rane ji 2000");
  assert.equal(q.card?.kind, "question");
  assert.match(q.reply?.en ?? "", /Set the bill to ₹2,000, or add ₹2,000/);
  assert.match(q.reply?.hi ?? "", /बिल 2,000 करें या 2,000 और जोड़ें/);
  assert.equal(await total(w), 7500, "nothing saved while asked");
  await say(w, "set karo");
  assert.equal(await total(w), 2000);
  await say(w, "undo");
  await say(w, "Rane ji ka 2000");
  await say(w, "aur jodo");
  assert.equal(await total(w), 9500);
  await say(w, "undo");
  await say(w, "राणे जी 2000");
  await say(w, "जोड़ दो");
  assert.equal(await total(w), 9500);
});

test("a set bill on an old finished job still sets it, and the reply names the job and both figures", async () => {
  const w = await world();
  await say(w, "kaam ho gaya", { screen: "job", job_id: String(w.rane) });
  assert.equal(
    (await w.kit.db.query<{ s: string }>("SELECT status AS s FROM job WHERE id = $1", [w.rane]))[0]
      ?.s,
    "completed",
  );
  w.kit.clock.advance(2 * 24 * 3600_000); // another day
  const r = await say(w, "Rane ji ka bill 2000 kar do");
  assert.equal(await total(w), 2000);
  assert.match(r.reply?.en ?? "", /old job #6/);
  assert.match(r.reply?.en ?? "", /₹7,500 to ₹2,000/);
  assert.match(r.reply?.hi ?? "", /पुराना जॉब #6/);
  await say(w, "undo");
  assert.equal(await total(w), 7500);
  // a bare figure for a finished job is not asked about: it is a new visit, as before
  const jobs = await jobCount(w);
  await say(w, "Rane ji 2000");
  assert.equal(await jobCount(w), jobs + 1);
});

test("the money guard still asks about an absurd figure", async () => {
  const w = await world();
  const r = await w.preview("Rane ji ka bill 75000000 kar do");
  assert.notEqual(r.card?.kind === "saved" && jobOf(r)?.total, 75000000);
  assert.equal(await total(w), 7500);
});
