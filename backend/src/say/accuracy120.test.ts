// The 120 spoken cases (Hinglish, Devanagari, English; one-turn and corrections), read through the whole /say path
// with the rules only (no model keys). Each case: customer, new or old job, bill / paid / parts cost.
// MIN_PASS is a ratchet: raise it when more cases pass, never lower it. Failing ids print in the message.
// Run one case: ONLY=H03,E13 node --test src/say/accuracy120.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

const MIN_PASS = 118;
after(closeTestDb);

type Case = [
  string,
  string,
  string[],
  string,
  number | "new" | "none",
  number,
  number,
  number | null,
  string?,
];
const cases = JSON.parse(
  readFileSync(new URL("./accuracy120.cases.json", import.meta.url), "utf8"),
) as Case[];
const only = process.env.ONLY?.split(",");

test("120 spoken cases: pass count does not fall", { timeout: 300_000 }, async () => {
  const failed: string[] = [];
  let pass = 0;
  let ran = 0;
  for (const [id, , turns, cust, job, bill, paid, cost] of cases) {
    if (only && !only.includes(id)) continue;
    ran++;
    const kit = await makeKit({ seed: true });
    const t = await kit.login("9000000001", "111111");
    const shop = (
      await kit.db.query<{ shop_id: number }>(`SELECT shop_id FROM "user" WHERE phone='9000000001'`)
    )[0]?.shop_id;
    const maxBefore = Number(
      (
        await kit.db.query<{ m: number }>(
          "SELECT COALESCE(MAX(number),0) AS m FROM job WHERE shop_id=$1",
          [shop],
        )
      )[0]?.m,
    );
    for (const text of turns) {
      // biome-ignore lint/suspicious/noExplicitAny: the say reply shape is loose here
      const r: any = await kit.say(t, { text, hold: "true", source: "voice", screen: "home" });
      if (r.held?.id)
        await kit.app.inject({
          method: "POST",
          url: `/api/held/${r.held.id}/commit`,
          headers: { authorization: `Bearer ${t}` },
        });
    }
    const rows = await kit.db.query<{ number: number; total: number; paid: number; cost: number }>(
      `SELECT j.number, j.total, j.paid,
        COALESCE((SELECT SUM(u.amount) FROM job_update u WHERE u.job_id=j.id AND u.deleted_at IS NULL AND u.amount_kind='cost'),0)::int AS cost
       FROM job j JOIN customer c ON c.id=j.customer_id
       WHERE j.shop_id=$1 AND j.deleted_at IS NULL AND c.name ILIKE $2 ORDER BY j.number`,
      [shop, `${cust.replace(/ ji$/, "")}%`],
    );
    const fresh = rows.filter((r) => r.number > maxBefore);
    let ok: boolean;
    if (job === "none") ok = fresh.length === 0;
    else {
      const got = job === "new" ? fresh[fresh.length - 1] : rows.find((r) => r.number === job);
      ok =
        got !== undefined &&
        (job === "new" ? fresh.length === 1 : fresh.length === 0) &&
        Number(got.total) === bill &&
        Number(got.paid) === paid &&
        (cost === null || Number(got.cost) === cost);
    }
    if (ok) pass++;
    else failed.push(id);
  }
  if (only) return;
  assert.ok(
    pass >= MIN_PASS,
    `${pass} of ${ran} pass, need ${MIN_PASS}; failing: ${failed.join(" ")}`,
  );
  console.log(`accuracy120: ${pass}/${ran}; failing: ${failed.join(" ")}`);
});
