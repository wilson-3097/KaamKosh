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

// An amount for an open job is a payment; said as the bill changed, the bill is set and the paid amount stays.
for (const [text, total, paid] of [
  ["Rane ji ka bill badal ke 9000 ho gaya", 9000, 2000],
  ["Rane ji ka bill badla, ab 9000", 9000, 2000],
  ["राणे जी का बिल बदल के 9000 हो गया", 9000, 2000],
  ["Rane ji's bill changed to 9000", 9000, 2000],
  ["Rane ji ka naya bill 9000", 9000, 2000],
  ["Rane ji ka bill badal ke 9000 ho gaya, 1000 aur mile", 9000, 3000],
  ["Rane ji ka switch badla 500", 8000, 2500],
] as const) {
  test(`bill changed wording sets the bill: ${text}`, async () => {
    const { kit, token, jobs } = await setup();
    await kit.say(token, { text, source: "voice", screen: "home" });
    const j = (await jobs("Rane")).find((x) => x.number === 6);
    assert.equal(Number(j?.total), total);
    assert.equal(Number(j?.paid), paid);
  });
}

// A new-work cue starts a new job and leaves the open one alone; "naya job" with a bill keeps the bill.
for (const [text, name, old, total] of [
  ["Rane ji ka naya kaam, bill 500", "Rane", [6, 7500, 2000], 500],
  ["Rane ji ka dusra kaam, bill 500", "Rane", [6, 7500, 2000], 500],
  ["Naya job, Rane ji ka fan lagaya 500", "Rane", [6, 7500, 2000], 500],
  ["Naya job, Mehta ji ka fan lagaya 500", "Mehta", [3, 2400, 0], 500],
  ["Naya job, Arora ji ka fan lagaya 500", "Arora", null, 500],
] as const) {
  test(`new job cue keeps the open job and saves the bill: ${text}`, async () => {
    const { kit, token, jobs } = await setup();
    await kit.say(token, { text, source: "voice", screen: "home" });
    const all = (await jobs(name)).map((x) => [x.number, Number(x.total), Number(x.paid)]);
    const fresh = all.at(-1);
    assert.deepEqual(fresh?.slice(1), [total, total]);
    if (old) assert.deepEqual(all[0], old);
    assert.equal(all.length, old ? 2 : 1);
  });
}
