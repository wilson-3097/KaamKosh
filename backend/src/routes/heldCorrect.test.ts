// "nahi, barah sau" said after a read-back saved itself: it changes the amount, it never adds to it (30 Nov).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { HeldResult } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

type Kit = Awaited<ReturnType<typeof makeKit>>;
const post = async (kit: Kit, token: string, url: string) =>
  JSON.parse(
    (await kit.app.inject({ method: "POST", url, headers: { authorization: `Bearer ${token}` } }))
      .body,
  ) as HeldResult;
const totalOf = async (kit: Kit, name: string) =>
  Number(
    (
      await kit.db.query<{ total: number }>(
        "SELECT j.total FROM job j JOIN customer c ON c.id = j.customer_id WHERE c.name ILIKE $1 AND j.deleted_at IS NULL ORDER BY j.id DESC LIMIT 1",
        [`${name}%`],
      )
    )[0]?.total,
  );

for (const [fix, held] of [
  ["nahi, barah sau", false],
  ["nahi, barah sau", true],
  ["नहीं बारह सौ", true],
  ["nahi 1200", true],
] as const) {
  test(`after a held save: "${fix}" (${held ? "held too" : "at once"}) makes 700 into 1,200`, async () => {
    const kit = await makeKit({ seed: "all" });
    const t = await kit.login("9000000001", "111111");
    const r = await kit.say(t, {
      text: "Iqbal ji ke ghar ceiling fan lagaya, 700 liye",
      hold: "true",
    });
    await post(kit, t, `/api/held/${r.held?.id}/commit`);
    assert.equal(await totalOf(kit, "Iqbal"), 700);
    const c = await kit.say(t, held ? { text: fix, hold: "true" } : { text: fix });
    if (held && c.held) await post(kit, t, `/api/held/${c.held.id}/commit`);
    assert.equal(await totalOf(kit, "Iqbal"), 1200, c.reply?.en);
  });
}
