// Policy: an amount said for a customer whose job is still open from an earlier day updates that job, never a new one.
// Completed jobs keep the old rule (a new sentence is a new job); a change to a finished job of another day is held with
// the old_job reason.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

async function setup() {
  const kit = await makeKit({ seed: true });
  const token = await kit.login("9000000001", "111111");
  const jobs = async (name: string) =>
    kit.db.query<{ number: number; status: string; paid: number; total: number }>(
      `SELECT j.number, j.status, j.paid, j.total FROM job j JOIN customer c ON c.id = j.customer_id
        WHERE c.name ILIKE $1 AND j.deleted_at IS NULL ORDER BY j.number`,
      [`${name}%`],
    );
  return { kit, token, jobs };
}

test("a bill said for a customer with one open older job updates that job", async () => {
  const { kit, token, jobs } = await setup();
  const before = await jobs("Deshmukh");
  assert.equal(before.length, 1);
  assert.notEqual(before[0]?.status, "completed");
  const r = await kit.say(token, {
    text: "Deshmukh ji ka inverter 5500 ka final, 5000 mile",
    source: "voice",
    screen: "home",
  });
  assert.equal(r.card?.kind === "saved" && r.card.is_new, false);
  const after = await jobs("Deshmukh");
  assert.equal(after.length, 1);
  assert.equal(Number(after[0]?.total), 5500);
  assert.equal(Number(after[0]?.paid), 5000);
});

test("a customer with only completed jobs still gets a new job", async () => {
  const { kit, token, jobs } = await setup();
  await kit.say(token, {
    text: "Sharma ji ke yahan fan lagaya 800",
    source: "voice",
    screen: "home",
  });
  const first = await jobs("Sharma");
  await kit.db.query(
    `UPDATE job SET status = 'completed', completed_at = created_at WHERE id IN (SELECT id FROM job WHERE number = $1)`,
    [first.at(-1)?.number],
  );
  kit.clock.advance(3 * 24 * 3600_000);
  const n = (await jobs("Sharma")).length;
  await kit.say(token, {
    text: "Sharma ji ke yahan switch badla 300 liye",
    source: "voice",
    screen: "home",
  });
  assert.equal((await jobs("Sharma")).length, n + 1);
});

test("a change to a finished job of another day is held with old_job and names the job", async () => {
  const { kit, token } = await setup();
  await kit.say(token, { text: "kaam ho gaya", screen: "job", job_id: "6", source: "typed" });
  kit.clock.advance(2 * 24 * 3600_000);
  const r = await kit.say(token, {
    text: "Rane ji ka bill 2000 kar do",
    source: "voice",
    screen: "home",
    hold: "true",
  });
  assert.ok(r.held);
  assert.ok(r.review?.reasons.includes("old_job"));
  assert.match(r.reply?.en ?? "", /^On old job 6:/);
});
