// The report extras of an Ask answer (askDetail.ts): every number is counted, none invented.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { AskResponse } from "@kaamkosh/shared/types";
import { closeTestDb, IST_NOON, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);
const IMRAN = ["9000000001", "111111"] as const;

async function ask(kit: Kit, token: string, text: string): Promise<AskResponse> {
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${token}` },
    payload: { client_id: randomUUID(), text },
  });
  assert.equal(res.statusCode, 200, res.body);
  return JSON.parse(res.body) as AskResponse;
}

test("who owes: the list adds up to the figure, with ages and follow-ups", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "Kiska paisa baaki hai?");
  const d = a.result?.detail;
  assert.ok(d?.owed && d.owed.length > 0);
  assert.equal(d.focus, "pending");
  assert.equal(
    d.owed.reduce((n, r) => n + r.value, 0),
    d.total?.value,
  );
  if (a.result?.kind === "table")
    assert.equal(
      a.result.rows.reduce((n, r) => n + r.value, 0),
      d.total?.value,
    );
  assert.ok(d.owed.every((r) => r.days >= 0));
  assert.equal(d.followups.length, 3);
});

test("earned: the trend sums to the figure; the best point is in it; parts add to profit", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "Pichhle mahine kitna kamaya?");
  assert.ok(a.result?.kind === "figures");
  const d = a.result.detail;
  assert.ok(d?.trend && d.trend.points.length >= 2);
  const hero = a.result.figures[0]?.value ?? 0;
  assert.equal(
    d.trend.points.reduce((n, p) => n + p.value, 0),
    hero,
  );
  assert.ok(d.best && d.trend.points.some((p) => p.at === d.best?.at && p.value === d.best.value));
  assert.equal(d.parts?.revenue, hero);
});

test("profit: top and worst jobs never overlap and their profit adds up", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "Pichhle mahine kitna bacha?");
  assert.ok(a.result?.kind === "figures");
  const d = a.result.detail;
  assert.equal(d?.focus, "kept");
  const ids = [...(d?.jobs?.top ?? []), ...(d?.jobs?.low ?? [])].map((j) => j.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const j of d?.jobs?.top ?? []) assert.equal(j.profit, j.revenue - j.cost);
  const kept = a.result.figures.find((f) => f.measure === "kept")?.value;
  assert.equal((d?.parts?.revenue ?? 0) - (d?.parts?.cost ?? 0), kept);
});

test("by work type: the total covers every row", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "Kis kaam se sabse zyada kamaai hui?");
  assert.ok(a.result?.kind === "table");
  const shown = a.result.rows.reduce((n, r) => n + r.value, 0);
  assert.ok((a.result.detail?.total?.value ?? 0) >= shown);
});

test("'how much money is owed to me' is answered with who owes it", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "how much money is owed to me");
  assert.ok(a.result, a.reply.en);
  assert.ok((a.result.detail?.owed ?? []).length > 0);
});
