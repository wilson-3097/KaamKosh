// A technician never reads a bill, even when it was said inside a work sentence ("battery changed, bill of 7342")
// or came with no amount ("8643 liye, 2917 baaki"). Driven through the real routes as the seeded technician.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const BILLS = /7342|7344|7346|8643|2917|5821/;

async function get(kit: Kit, token: string, url: string): Promise<unknown> {
  const r = await kit.app.inject({
    method: "GET",
    url,
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(r.statusCode, 200, `${url}: ${r.body}`);
  return r.json();
}

async function rig() {
  const kit = await makeKit();
  const manager = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const made = await kit.say(manager, { text: "naya job Gupta ji ki scooter, chain loose" });
  const jobId = made.card?.kind === "saved" ? made.card.job.id : 0;
  // the technician reads only jobs they are involved in
  await kit.db.query(
    `UPDATE job SET assigned_to = (SELECT id FROM "user" WHERE phone = $1) WHERE id = $2`,
    [RAJU[0], jobId],
  );
  await kit.say(manager, {
    screen: "job",
    job_id: String(jobId),
    text: "chain badli, 5821 ka bill",
  });
  return { kit, manager, raju, jobId };
}

async function everythingRajuSees(kit: Kit, raju: string, jobId: number): Promise<string[]> {
  const out = [
    await get(kit, raju, `/api/jobs/${jobId}`),
    await get(kit, raju, "/api/jobs"),
    await get(kit, raju, "/api/summary"),
    await get(kit, raju, "/api/jobs?q=battery"),
    await get(kit, raju, "/api/jobs?q=gupta"),
  ].map((x) => JSON.stringify(x));
  for (const text of ["Gupta ji ka kya hua", "Gupta ji ka history", "mera aaj ka kaam"]) {
    kit.clock.advance(61_000);
    const r = await kit.say(raju, { text });
    if (process.env.SHOW)
      console.log(text, "=>", r.reply?.en, JSON.stringify(r.card)?.slice(0, 300));
    out.push(JSON.stringify(r));
  }
  return out;
}

test("a figure said with no amount row is not shown on the technician's job page", async () => {
  const { kit, raju, jobId } = await rig();
  kit.clock.advance(61_000);
  await kit.say(raju, { screen: "job", job_id: String(jobId), text: "8643 liye, 2917 baaki" });
  for (const seen of await everythingRajuSees(kit, raju, jobId))
    assert.doesNotMatch(
      seen,
      BILLS,
      seen.slice(Math.max(0, seen.search(BILLS) - 150), seen.search(BILLS) + 60),
    );
});

test("a bill inside a work sentence never reaches the technician, in either script", async () => {
  const { kit, raju, jobId } = await rig();
  const userId = (
    await kit.db.query<{ id: number }>(`SELECT id FROM "user" WHERE role = 'manager'`)
  )[0]?.id as number;
  // each one in turn is the latest work on the job, which is what "Gupta ji ka kya hua" reads out
  for (const w of [
    "बैटरी बदल दी, 7342 का बिल",
    "Replaced the battery, bill of 7344",
    "battery badli, 7346 रुपये का बिल",
  ]) {
    await kit.db.query(
      "INSERT INTO job_update (job_id, user_id, transcript, work_done) VALUES ($1, $2, $3, $3)",
      [jobId, userId, w],
    );
    for (const seen of await everythingRajuSees(kit, raju, jobId))
      assert.doesNotMatch(seen, BILLS, w);
  }
});

test("answer rows and open-job chips of a job with a bill keep the customer and the vehicle", async () => {
  const { kit, raju } = await rig();
  kit.clock.advance(61_000);
  const r = await kit.say(raju, { text: "Gupta ji ka history" });
  const rows = r.card?.kind === "answer" ? r.card.list : [];
  assert.ok(rows.length > 0, "the answer lists the job");
  assert.ok(
    rows.every((x) => x.title.trim() !== ""),
    JSON.stringify(rows.map((x) => x.title)),
  );
  assert.doesNotMatch(JSON.stringify(r), BILLS);
});
