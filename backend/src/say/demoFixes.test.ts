import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const jobsOf = async (kit: Awaited<ReturnType<typeof makeKit>>, name: string) =>
  kit.db.query<{ id: number; bill: string; cost: string }>(
    `SELECT j.id,
      (SELECT coalesce(sum(amount),0) FROM job_update u WHERE u.job_id=j.id AND u.deleted_at IS NULL AND u.amount_kind='charged') AS bill,
      (SELECT coalesce(sum(amount),0) FROM job_update u WHERE u.job_id=j.id AND u.deleted_at IS NULL AND u.amount_kind='cost') AS cost
     FROM job j JOIN customer c ON c.id=j.customer_id
     WHERE c.name ILIKE $1 AND j.shop_id=1 AND j.deleted_at IS NULL ORDER BY j.id DESC`,
    [`%${name}%`],
  );

test("a new job's parts cost is saved with it", async () => {
  const kit = await makeKit();
  const tok = await kit.login("9000000001", "111111");
  await kit.say(tok, { text: "Mehta ji ka naya job, fan theek kiya 500, parts 300" });
  const [job] = await jobsOf(kit, "mehta");
  assert.equal(Number(job?.cost), 300);
  assert.equal(Number(job?.bill), 500);
});

test("nahi, <other customer> after a new job moves the sale to that customer", async () => {
  const kit = await makeKit();
  const tok = await kit.login("9000000001", "111111");
  await kit.say(tok, { text: "Mehta ji ka naya job, fan theek kiya 500" });
  await kit.say(tok, { text: "nahi Gupta ji ka tha" });
  const [gupta] = await jobsOf(kit, "gupta");
  assert.equal(Number(gupta?.bill), 500);
});

test("more for a customer with an open job is added to it, never a new job", async () => {
  const kit = await makeKit();
  const tok = await kit.login("9000000001", "111111");
  await kit.say(tok, { text: "Sharma ji ke yahan wiring shuru ki, 2000 advance liya" });
  const before = (await jobsOf(kit, "sharma")).length;
  await kit.say(tok, { text: "Sharma ji ka 300 aur laga do" });
  assert.equal((await jobsOf(kit, "sharma")).length, before);
});
