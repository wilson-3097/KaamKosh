import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import type { Auth } from "../routes/auth.ts";
import { sessionIdOf } from "../routes/auth.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { claim, runSentence, type SayInput } from "./pipeline.ts";

after(closeTestDb);

type Session = { token: string; auth: Auth; deps: Deps };
async function session(kit: Kit, mobile: string, otp: string): Promise<Session> {
  const token = sessionIdOf(await kit.login(mobile, otp)); // the session row id: tokens are stored hashed
  const row = (
    await kit.db.query<{ user_id: number; shop_id: number; role: Auth["role"] }>(
      `SELECT s.user_id, u.shop_id, u.role FROM session s JOIN "user" u ON u.id = s.user_id WHERE s.id = $1`,
      [token],
    )
  )[0];
  if (!row) throw new Error("no session");
  return {
    token,
    auth: { sessionId: token, userId: row.user_id, shopId: row.shop_id, role: row.role },
    deps: { db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch },
  };
}
let seq = 0;
async function say(s: Session, text: string, extra: Partial<SayInput> = {}): Promise<SayResponse> {
  const input: SayInput = {
    text,
    screen: extra.jobId ? "job" : "jobs",
    source: "typed",
    jobId: null,
    create: false,
    clientId: `c${++seq}`,
    claimedAt: "",
    ...extra,
  };
  const c = await claim(s.deps.db, s.auth.sessionId, input.clientId, s.auth.userId, s.deps.now());
  assert.equal(c.state, "run");
  return runSentence({ ...input, claimedAt: c.token }, s.auth, s.deps);
}
const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;
const FAN = "Verma ji ke yahan fan ke 400 lage, 1000 liye";
const TV = "Verma ji ka TV bhi theek kiya, 300 lage, 500 liye";
const DAY_MS = 24 * 3600_000;

type JobRow = { id: number; number: number; total: number; paid: number; status: string };
const vermaJobs = (kit: Kit) =>
  kit.db.query<JobRow>(
    `SELECT j.id, j.number, j.total, j.paid, j.status FROM job j JOIN customer c ON c.id = j.customer_id
      WHERE c.name = 'Verma ji' AND j.deleted_at IS NULL
        AND j.shop_id = (SELECT id FROM shop WHERE kind = 'solo' LIMIT 1) ORDER BY j.id`,
  );
const costOf = async (kit: Kit, jobId: number) =>
  Number(
    (
      await kit.db.query<{ n: string }>(
        "SELECT coalesce(sum(amount), 0) AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL",
        [jobId],
      )
    )[0]?.n,
  );

async function solo(at?: string) {
  const kit = await makeKit(at ? { at } : {});
  return { kit, s: await session(kit, ...IMRAN) };
}

test("solo: a second sentence for Verma ji the same day goes onto his job, and the money adds up", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  kit.clock.advance(3 * 3600_000);
  const b = await say(s, TV);
  const jobs = await vermaJobs(kit);
  assert.equal(jobs.length, 1, "no second job");
  const [job] = jobs as [JobRow];
  assert.match(b.reply?.en ?? "", new RegExp(`^Added to job ${job.number} \\(Verma ji\\)`));
  assert.match(b.reply?.en ?? "", /Job total ₹1,500\./);
  assert.match(b.reply?.hi ?? "", /में जोड़ दिया/);
  assert.equal(b.card?.kind, "saved");
  assert.equal(b.card?.kind === "saved" && b.card.is_new, false);
  assert.deepEqual([job.total, job.paid, job.status], [1500, 1500, "completed"]);
  assert.equal(await costOf(kit, job.id), 700, "both costs, none twice");
});

test("solo: typed English and Hindi script reach the same job", async () => {
  const { kit, s } = await solo();
  await say(s, "Verma ji, fixed the fan, charged 1000");
  await say(s, "Verma ji, fixed the TV, charged 500");
  const jobs = await vermaJobs(kit);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.total, 1500);
});

test("solo: Devanagari sentences reach the same job", async () => {
  const { kit, s } = await solo();
  const top = async () =>
    Number((await kit.db.query<{ m: string }>("SELECT max(id) AS m FROM job"))[0]?.m);
  const seeded = await top();
  await say(s, "गुप्ता जी का पंखा ठीक किया, 400 लगे, 1000 लिए");
  await say(s, "गुप्ता जी का टीवी भी ठीक किया, 300 लगे, 500 लिए");
  console.log(
    await kit.db.query(
      "SELECT j.id, c.id cid, c.name, c.name_spoken FROM job j JOIN customer c ON c.id=j.customer_id WHERE j.id > $1",
      [seeded],
    ),
  );
  const rows = await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id > $1", [
    seeded,
  ]);
  assert.deepEqual(rows, [{ total: 1500 }]);
});

test("solo: the read-back says it is adding to today's job, in every language, and saves nothing", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  const before = await kit.db.query("SELECT 1 FROM job_update");
  const input: SayInput = {
    text: TV,
    screen: "jobs",
    source: "typed",
    jobId: null,
    create: false,
    clientId: "held1",
    claimedAt: "",
  };
  const c = await claim(kit.db, s.auth.sessionId, input.clientId, s.auth.userId, s.deps.now());
  assert.equal(c.state, "run");
  const held = await runSentence(
    { ...input, claimedAt: c.token },
    s.auth,
    s.deps,
    null,
    undefined,
    undefined,
    true,
  );
  const [job] = (await vermaJobs(kit)) as [JobRow];
  assert.ok(held.held);
  assert.match(
    held.reply?.en ?? "",
    new RegExp(`^Adding to today's job ${job.number} \\(Verma ji\\):`),
  );
  assert.doesNotMatch(held.reply?.en ?? "", /Saved|Added/);
  assert.match(held.reply?.hi ?? "", /^आज के जॉब .* में जोड़ रहे हैं/u);
  assert.match(held.reply?.kn ?? "", /^ಇಂದಿನ job .*ಗೆ ಸೇರಿಸಲಾಗುತ್ತಿದೆ/u);
  assert.match(held.reply?.bn ?? "", /^আজকের job .*-এ যোগ করা হচ্ছে/u);
  assert.match(held.reply?.ta ?? "", /^இன்றைய job .*-இல் சேர்க்கப்படுகிறது/u);
  assert.equal((await kit.db.query("SELECT 1 FROM job_update")).length, before.length);
  assert.equal(job.total, 1000, "still the first update only");
});

test("solo: undo takes back only what was added and keeps the job", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  await say(s, TV);
  const undone = await say(s, "hata do");
  assert.equal(undone.intent, "undo");
  const jobs = await vermaJobs(kit);
  assert.equal(jobs.length, 1, "the job stays");
  assert.deepEqual([jobs[0]?.total, jobs[0]?.paid], [1000, 1000]);
  assert.equal(await costOf(kit, jobs[0]?.id as number), 400);
});

test("solo: a corrected amount replaces the added one, it does not add again", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  await say(s, TV);
  await say(s, "nahi, 600");
  const jobs = await vermaJobs(kit);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.total, 1600);
});

test("solo: 'alag job' and 'naya job' still make a job of their own", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  await say(s, "Verma ji ka alag job, TV theek kiya, 300 lage, 500 liye");
  assert.equal((await vermaJobs(kit)).length, 2);
  const opened = await say(s, "Verma ji ka naya job banao");
  assert.equal(opened.intent, "new_job");
  assert.equal((await vermaJobs(kit)).length, 3);
});

test("solo: two jobs the same day, the newest one is taken and named", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  await say(s, "Verma ji ka alag job, TV theek kiya, 500 liye");
  const [first, second] = (await vermaJobs(kit)) as [JobRow, JobRow];
  const c = await say(s, "Verma ji ka AC bhi theek kiya, 200 liye");
  assert.equal((await vermaJobs(kit)).length, 2);
  assert.match(c.reply?.en ?? "", new RegExp(`^Added to job ${second.number} `));
  const after = await vermaJobs(kit);
  assert.equal(after[0]?.total, first.total, "the older one is untouched");
  assert.equal(after[1]?.total, 700);
});

test("solo: a job of an earlier day is not reused", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  kit.clock.advance(DAY_MS);
  const b = await say(s, TV);
  assert.equal((await vermaJobs(kit)).length, 2);
  assert.match(b.reply?.en ?? "", /^Saved for Verma ji/);
});

test("solo: a job the manager confirmed today is not reopened, and the reply says so", async () => {
  const { kit, s } = await solo();
  await say(s, FAN);
  const [job] = (await vermaJobs(kit)) as [JobRow];
  await kit.db.query(
    "UPDATE job SET confirmed_at = now(), confirmed_by = created_by WHERE id = $1",
    [job.id],
  );
  const b = await say(s, TV);
  assert.equal((await vermaJobs(kit)).length, 2);
  assert.match(b.reply?.en ?? "", /^Saved for Verma ji/);
  assert.match(b.reply?.en ?? "", new RegExp(`Today's job ${job.number} is already confirmed`));
});

test("team: Meena's second sentence for the same customer already goes onto the same job", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...MEENA);
  const count = () => kit.db.query("SELECT 1 FROM job");
  const a = await say(s, "Gupta ji ka fan theek kiya, 800, completed", { create: true });
  const n = (await count()).length;
  kit.clock.advance(3 * 3600_000);
  const b = await say(s, "Gupta ji, fixed the TV, charged 500");
  assert.equal(a.card?.kind, "saved");
  assert.equal(b.card?.kind, "saved");
  assert.equal((await count()).length, n, "no second job");
  assert.match(b.reply?.en ?? "", /Job total ₹1,300\./);
});

test("solo: money words on the added sentence: received now, or still due", async () => {
  const cases: [string, number, number][] = [
    ["Verma ji ka TV bhi theek kiya, 300 lage, 500 liye", 1500, 1500],
    ["Verma ji ka TV bhi theek kiya, 300 lage, 500 mil gaye", 1500, 1500],
    ["Verma ji ka TV bhi theek kiya, 300 lage, 500 mile", 1500, 1500],
    ["Verma ji ka TV bhi theek kiya, 300 lage, 500 lunga", 1500, 1500], // no pending cue: the 500 is received too (default paid)
    ["Verma ji ka TV bhi theek kiya, 300 lage, 500 baaki", 1500, 1000],
  ];
  for (const [text, total, paid] of cases) {
    const { kit, s } = await solo();
    await say(s, FAN);
    await say(s, text);
    const jobs = await vermaJobs(kit);
    assert.deepEqual([jobs.length, jobs[0]?.total, jobs[0]?.paid], [1, total, paid], text);
  }
});

// The same customer said again the same day to fix the amount: the job's amount (and parts cost) is set, not added.
const jobsOf = (kit: Kit, name: string) =>
  kit.db.query<JobRow>(
    `SELECT j.id, j.number, j.total, j.paid, j.status FROM job j JOIN customer c ON c.id = j.customer_id
      WHERE c.name = $1 AND j.deleted_at IS NULL
        AND j.shop_id = (SELECT id FROM shop WHERE kind = 'solo' LIMIT 1) ORDER BY j.id`,
    [name],
  );
const FIRST = "Sharma ji ke yahan fan lagaya, 1500 liye";
test("solo: a named correction the same day sets the amount, it does not add", async () => {
  const cases: [string, number, number | null][] = [
    ["Sharma ji ka 1500 nahi, 1600 tha", 1600, null],
    ["Sharma ji ka amount 1500 nahi 1600 hai", 1600, null],
    ["Sharma ji, not 1500, it was 1600", 1600, null],
    ["Sharma ji ka amount 1700 kar do", 1700, null],
    ["Sharma ji ke yahan 1600 liye the, 1500 nahi", 1600, null],
    ["Sharma ji ka 1600 hai, parts 300", 1600, 300],
    ["Sharma ji, amount 1600, parts cost 300", 1600, 300],
  ];
  const bad: string[] = [];
  for (const [text, total, cost] of cases) {
    const { kit, s } = await solo();
    await say(s, FIRST);
    const before = await jobsOf(kit, "Sharma ji");
    const r = await say(s, text);
    const jobs = await jobsOf(kit, "Sharma ji");
    const job = jobs.at(-1) as JobRow;
    try {
      assert.equal(jobs.length, before.length, `${text}: no new job`);
      assert.equal(job.total, total, `${text}: total`);
      if (cost !== null) assert.equal(await costOf(kit, job.id), cost, `${text}: parts cost`);
      assert.match(
        r.reply?.en ?? "",
        new RegExp(
          `^Job ${job.number} \\(Sharma ji\\): amount changed from ₹1,500 to ₹${total.toLocaleString("en-IN")}`,
        ),
        `${text}: reply ${r.reply?.en}`,
      );
      if (cost !== null) assert.match(r.reply?.en ?? "", /parts cost/i, `${text}: cost reply`);
    } catch (e) {
      bad.push(
        `${(e as Error).message} [total ${job.total}, cost ${await costOf(kit, job.id)}, jobs ${jobs.length}, intent ${r.intent}]`,
      );
    }
  }
  assert.deepEqual(bad, []);
});

test("solo: new work the same day still adds", async () => {
  for (const [text, total] of [
    ["Sharma ji ke yahan TV bhi theek kiya, 400 aur liye", 1900],
    ["Sharma ji ka TV bhi theek kiya, aur 400", 1900],
  ] as const) {
    const { kit, s } = await solo();
    await say(s, FIRST);
    await say(s, text);
    const job = (await jobsOf(kit, "Sharma ji")).at(-1) as JobRow;
    assert.equal(job.total, total, text);
  }
});

test("solo: 'nahi, 1600' right after a save corrects it", async () => {
  const { kit, s } = await solo();
  await say(s, FIRST);
  await say(s, "nahi, 1600");
  const job = (await jobsOf(kit, "Sharma ji")).at(-1) as JobRow;
  assert.equal(job.total, 1600);
});

test("solo: one undo takes back a same-day amount and parts cost fix", async () => {
  const { kit, s } = await solo();
  await say(s, FIRST);
  await say(s, "Sharma ji, amount 1600, parts cost 300");
  await say(s, "hata do");
  const job = (await jobsOf(kit, "Sharma ji")).at(-1) as JobRow;
  assert.deepEqual([job.total, await costOf(kit, job.id)], [1500, 0]);
});
