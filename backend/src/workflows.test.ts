// The sample lines through the real HTTP routes, in order, as a second app would send them (design 14).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SAMPLES } from "@kaamkosh/shared/samples";
import type { JobDetail, JobSummary } from "@kaamkosh/shared/types";
import { closeTestDb, IST_0001, IST_2359, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const S = (n: number) => SAMPLES[n - 1] as (typeof SAMPLES)[number];
const IMRAN = ["9000000001", "1111"] as const;
const RAJU = ["9000000003", "3333"] as const;
const MEENA = ["9000000002", "2222"] as const;
const script = (s: (typeof SAMPLES)[number], deva: boolean) => (deva ? s.deva : s.latin);

async function jobsOf(kit: Kit, token: string): Promise<JobSummary[]> {
  const r = await kit.app.inject({
    method: "GET",
    url: "/api/jobs",
    headers: { authorization: `Bearer ${token}` },
  });
  return (JSON.parse(r.body) as { jobs: JobSummary[] }).jobs;
}
async function pageOf(
  kit: Kit,
  token: string,
  number: number,
): Promise<{ id: number; detail: JobDetail }> {
  const id = (await jobsOf(kit, token)).find((j) => j.number === number)?.id as number;
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${token}` },
  });
  return { id, detail: JSON.parse(r.body) as JobDetail };
}

for (const deva of [false, true]) {
  const label = deva ? "Devanagari" : "Latin";

  test(`Imran, in order, ${label}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const history = await kit.say(t, { text: script(S(1), deva) });
    assert.equal(history.reply?.en, S(1).en);
    assert.equal(history.card?.kind, "answer");

    const work = await kit.say(t, { text: script(S(2), deva) });
    assert.equal(work.reply?.en, S(2).en);
    assert.equal(work.card?.kind, "saved");
    if (work.card?.kind === "saved") {
      assert.deepEqual(
        [work.card.job.status, work.card.job.total, work.card.job.payment],
        ["completed", 450, "received"],
      );
    }
    assert.equal(
      (await kit.say(t, { text: script(S(1), deva) })).reply?.en,
      "3 earlier jobs. The last one is read out.",
    );
    assert.equal((await kit.say(t, { text: script(S(6), deva) })).reply?.en, S(6).en);
    assert.equal((await kit.say(t, { text: script(S(1), deva) })).reply?.en, S(1).en);
  });

  test(`Raju, in order, ${label}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...RAJU);
    assert.equal((await kit.say(t, { text: script(S(3), deva) })).reply?.en, S(3).en);

    const finding = await kit.say(t, { text: script(S(4), deva) });
    assert.equal(finding.reply?.en, S(4).en);
    const j141 = (await jobsOf(kit, t)).find((j) => j.number === 141);
    assert.equal(j141?.status, "in_progress");

    const work = await kit.say(t, { text: script(S(5), deva) });
    assert.equal(work.reply?.en, S(5).en);
    const after = (await jobsOf(kit, t)).find((j) => j.number === 141);
    assert.deepEqual([after?.status, after?.total], ["completed", 1500]);

    const page = await pageOf(kit, t, 141);
    const pay = await kit.say(t, {
      text: deva ? "१५०० रुपये लिए" : "1500 rupaye liye",
      screen: "job",
      job_id: String(page.id),
    });
    assert.equal(
      pay.reply?.en,
      "Saved on job 141 (Sharma ji, Swift): payment note, ₹1500 received.",
    );
    const afterPay = (await jobsOf(kit, t)).find((j) => j.number === 141);
    assert.deepEqual([afterPay?.total, afterPay?.payment], [1500, "received"]);

    const undone = await kit.say(t, { text: script(S(6), deva) });
    assert.equal(undone.reply?.en, "Removed the last change on Sharma ji.");
    const detail = (await pageOf(kit, t, 141)).detail;
    assert.equal(detail.timeline[0]?.deleted_by, "Raju");
    assert.equal(detail.job.total, 1500);
  });
}

test("Raju's lines out of order: the history leads with the author", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  await kit.say(t, { text: S(5).latin });
  const h = await kit.say(t, { text: S(3).latin });
  assert.equal(h.reply?.en, "Raju reported this. Status: completed. 2 earlier visits.");
});

test("Money: an estimate, a charge that completes, then a payment", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const id = String((await jobsOf(kit, t)).find((j) => j.number === 141)?.id);
  const page = { screen: "job", job_id: id };
  await kit.say(t, { text: "1500 ka kharcha hai", ...page });
  await kit.say(t, { text: "1500 rupaye, gaadi de di", ...page });
  assert.equal((await jobsOf(kit, t)).find((j) => j.number === 141)?.total, 1500);
  await kit.say(t, { text: "1500 rupaye liye", ...page });
  const j = (await jobsOf(kit, t)).find((x) => x.number === 141);
  assert.deepEqual([j?.total, j?.payment], [1500, "received"]);
});

test("W3: one update lands on the right job each way", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const list = await jobsOf(kit, t);
  const id = (n: number) => list.find((j) => j.number === n)?.id as number;
  const latest = async (n: number) => (await pageOf(kit, t, n)).detail.timeline[0]?.transcript;

  await kit.say(t, { text: "chain set order kar diya", screen: "job", job_id: String(id(139)) });
  assert.equal(await latest(139), "chain set order kar diya");
  await kit.say(t, { text: "job 140, kaam chalu" });
  assert.equal(await latest(140), "job 140, kaam chalu");
  await kit.say(t, { text: "4321 wali WagonR, tyre badla" });
  assert.equal(await latest(140), "4321 wali WagonR, tyre badla");
  await kit.say(t, { text: "Sharma ji ki Swift, battery chahiye" });
  assert.equal(await latest(141), "Sharma ji ki Swift, battery chahiye");
});

test("W6: several fit, nothing fits, no open job, two amounts", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const before = (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n;
  const several = await kit.say(t, { text: "Sharma ji ki gaadi, kaam ho gaya" });
  assert.equal(several.reply?.en, "2 jobs match. Open one and say it again.");
  assert.equal(several.card?.kind === "answer" && several.card.list.length, 2);
  assert.equal(
    (await kit.say(t, { text: "Reddy ji ki Baleno, kaam ho gaya" })).reply?.en,
    "No open job by that name.",
  );
  assert.equal(
    (await kit.say(t, { text: "Verma ji ki Activa, kaam ho gaya" })).reply?.en,
    "No open job by that name.",
  );
  assert.equal(
    (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n,
    before,
  );
  const two = await kit.say(t, { text: "Sharma ji ki Swift, 500 liye, 200 baaki" });
  assert.match(two.reply?.en ?? "", /Two amounts heard\. Kept ₹500\.$/);
  const j = (await jobsOf(kit, t)).find((x) => x.number === 141);
  assert.deepEqual(
    [j?.total, j?.payment],
    [0, "received"].map((x, i) => (i === 0 ? 500 : x)),
  );
});

test("a different amount: 'saat sau' saves 700", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, { text: S(2).latin.replace("saadhe char sau", "saat sau") });
  assert.equal(r.card?.kind === "saved" && r.card.job.total, 700);
});

test("two sessions of Imran: an undo in one leaves the other's save", async () => {
  const kit = await makeKit();
  const a = await kit.login(...IMRAN);
  const b = await kit.login(...IMRAN);
  await kit.say(a, { text: S(2).latin });
  const before = (await jobsOf(kit, a)).length;
  const undoB = await kit.say(b, { text: "hata do" });
  assert.equal(undoB.reply?.en, "Nothing to remove.");
  assert.equal((await jobsOf(kit, a)).length, before);
});

test("Isolation: a save in a judge kit changes nothing elsewhere, and a team job id is a 404 there", async () => {
  const kit = await makeKit({ seed: "all" });
  const team = await kit.login(...RAJU);
  const judge = await kit.login("9000020001", "7201");
  const teamBefore = JSON.stringify(await jobsOf(kit, team));
  await kit.say(judge, { text: S(5).latin });
  assert.equal(JSON.stringify(await jobsOf(kit, team)), teamBefore);
  const teamJob = (await jobsOf(kit, team))[0]?.id;
  const r = await kit.sayRaw(judge, { text: "kaam chalu", screen: "job", job_id: String(teamJob) });
  assert.equal(r.status, 404);
  const judge2 = await kit.login("9000020002", "7202");
  assert.equal((await jobsOf(kit, judge2)).find((j) => j.number === 141)?.status, "new");
});

test("Midnight: a save at 23:59 is today's, and at 00:01 job 140 is overdue", async () => {
  const kit = await makeKit({ at: IST_2359 });
  const t = await kit.login(...RAJU);
  const r = await kit.say(t, { text: S(5).latin });
  assert.equal(r.card?.kind === "saved" && r.card.job.overdue, false);
  assert.equal((await jobsOf(kit, t)).find((j) => j.number === 140)?.overdue, false);
  kit.clock.set(IST_0001);
  assert.equal((await jobsOf(kit, t)).find((j) => j.number === 140)?.overdue, true);
});

test("Meena sees the same shop and a manager's P1 lines say 'not available yet'", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  assert.equal((await jobsOf(kit, t)).length, 25);
  assert.equal((await kit.say(t, { text: S(10).latin })).reply?.en, "Not available yet.");
  assert.equal((await kit.say(t, { text: S(9).latin })).reply?.en, "Not available yet.");
});
