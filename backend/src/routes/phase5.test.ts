// Phase 5: a name misheard and fixed once is matched the next time. The spelling lives on the customer.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { aliasWorthKeeping } from "../say/names.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

test("only a name that sounds like the new one is kept: Sharma to Gupta never is", () => {
  assert.equal(aliasWorthKeeping("Sharman ji", "Sharma ji"), true);
  assert.equal(aliasWorthKeeping("Sharma", "Gupta"), false);
  assert.equal(aliasWorthKeeping("Sharma", "Sharma"), false);
  assert.equal(aliasWorthKeeping("Raj", "Roj"), false); // under four letters
  assert.equal(aliasWorthKeeping("Sharma 2", "Sharma"), false); // a digit
});

const patch = (
  kit: Awaited<ReturnType<typeof makeKit>>,
  t: string,
  id: number,
  value: string,
  n: string,
) =>
  kit.app.inject({
    method: "PATCH",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${t}` },
    payload: { field: "customer", value, client_id: n },
  });

test("a typed fix of a name is remembered: the old spelling finds the customer, and the owner can delete it", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const made = await kit.say(t, {
    text: "naya job Raman ji ki Activa, brake kharab hai",
    create: "true",
  });
  const job = made.card?.kind === "saved" ? made.card.job : null;
  assert.ok(job, made.reply?.en);
  assert.equal((await patch(kit, t, job.id, "Ramen ji", "p5a")).statusCode, 200);
  const stored = await kit.db.query<{ aliases: string[] }>(
    "SELECT aliases FROM customer WHERE name = 'Ramen ji'",
  );
  assert.deepEqual(stored[0]?.aliases, ["Raman ji"]);
  // said the old way, the sentence still reaches that customer's job
  const next = await kit.say(t, { text: "Raman ji ki Activa ka 400 laga" });
  assert.equal(next.card?.kind === "saved" ? next.card.job.id : null, job.id, next.reply?.en);
  const list = await kit.app.inject({
    method: "GET",
    url: "/api/words",
    headers: { authorization: `Bearer ${t}` },
  });
  assert.deepEqual(
    JSON.parse(list.body).words.map((w: { alias: string }) => w.alias),
    ["Raman ji"],
  );
  const id = (
    await kit.db.query<{ id: number }>("SELECT id FROM customer WHERE name = 'Ramen ji'")
  )[0]?.id;
  const del = await kit.app.inject({
    method: "DELETE",
    url: `/api/words?entity=customer&id=${id}&alias=${encodeURIComponent("Raman ji")}`,
    headers: { authorization: `Bearer ${t}` },
  });
  assert.equal(del.statusCode, 200);
  assert.deepEqual(
    (
      await kit.db.query<{ aliases: string[] }>("SELECT aliases FROM customer WHERE id = $1", [id])
    )[0]?.aliases,
    [],
  );
});

test("a different name is no spelling: Sharma ji renamed Gupta ji stores nothing; a technician may not list words", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const raju = await kit.login("9000000003", "333333");
  const jobs = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: "/api/jobs",
        headers: { authorization: `Bearer ${t}` },
      })
    ).body,
  ).jobs as { id: number }[];
  const first = jobs[0]?.id as number;
  await patch(kit, t, first, "Zubair Khan", "p5b");
  const rows = await kit.db.query<{ n: number }>(
    "SELECT count(*) AS n FROM customer WHERE cardinality(aliases) > 0",
  );
  assert.equal(Number(rows[0]?.n), 0);
  const asTech = await kit.app.inject({
    method: "GET",
    url: "/api/words",
    headers: { authorization: `Bearer ${raju}` },
  });
  assert.equal(asTech.statusCode, 403);
});

test("DELETE /api/words: an id too big for int4 is a 400, not a 500", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const del = await kit.app.inject({
    method: "DELETE",
    url: "/api/words?entity=customer&id=3000000000&alias=x",
    headers: { authorization: `Bearer ${t}` },
  });
  assert.equal(del.statusCode, 400);
});
