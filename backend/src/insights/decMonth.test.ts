// B3: on 1-7 Dec the headline used the last 30 days while the December bar was calendar, so they disagreed.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Hisaab } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const DEC_7 = "2026-12-07T06:30:00.000Z";

test("explicit ?month= headline equals that month's bar; default stays 30 days with real range", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  kit.clock.set(DEC_7);
  const get = async (url: string) =>
    (
      await kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } })
    ).json() as Hisaab;

  const dec = await get("/api/hisaab?month=2026-12");
  const bar = dec.months.find((m) => m.month === "2026-12");
  assert.equal(dec.earned.value, bar?.earned ?? 0);
  assert.equal(dec.spent.value, bar?.spent ?? 0);
  assert.match(dec.range.en, /^Dec 1 /);

  const def = await get("/api/hisaab");
  assert.ok(def.earned.value > 0, "default keeps the last-30-days money");
  assert.match(def.range.en, /^Nov 8 /);
  assert.ok(def.earned.value > (bar?.earned ?? 0));
});
