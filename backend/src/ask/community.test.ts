import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { AskResponse } from "@kaamkosh/shared/types";
import { closeTestDb, IST_NOON, type Kit, makeKit } from "../testkit.ts";
import { communityKind } from "./community.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;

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

test("the rules read the three community questions and leave the money ones alone", () => {
  for (const [q, k] of [
    ["MCB ka bhaav kya hai", "rate"],
    ["copper wire kitne ka milta hai", "rate"],
    ["what is the rate of MCB", "rate"],
    ["MCB का भाव क्या है?", "rate"],
    ["Mere paas ke khule kaam?", "jobs"],
    ["aas paas koi kaam hai", "jobs"],
    ["koi kaam mil sakta hai", "jobs"],
    ["open jobs near me", "jobs"],
    ["Compressor kiske paas hai?", "parts"],
    ["kisi ke paas 16 A socket hai", "parts"],
    ["who has a compressor", "parts"],
    ["Pichhle mahine kitna kamaya?", null],
    ["Is mahine kisne kitne job kiye?", null],
    ["Kiska paisa baaki hai?", null],
  ] as const)
    assert.equal(communityKind(q), k, q);
});

test("rate, with the caller's own price; no match; jobs without customers; parts with phone only if shown", async () => {
  const kit = await makeKit({ at: IST_NOON, seed: "all" });
  const t = await kit.login(...IMRAN);

  const rate = await ask(kit, t, "Copper wire ka bhaav kya hai?");
  assert.equal(rate.mode.nlu, "rules");
  assert.ok(rate.community?.kind === "rate" && rate.community.rate);
  assert.equal(rate.community.rate.item, "Copper wire");
  assert.equal(rate.community.rate.low, 1500);
  assert.equal(rate.community.rate.reports, 14);
  assert.equal(rate.community.rate.verdict, "over"); // Imran paid more than the area high
  assert.ok(rate.reply.en.startsWith("Copper wire: ₹1,500-₹1,750 near you, 14 reports."));

  const labour = await ask(kit, t, "fan repair ka rate kya chal raha hai");
  assert.ok(
    labour.community?.kind === "rate" && labour.community.rate?.item === "Ceiling fan repair",
  );
  assert.equal(labour.community.group, "labour");

  const none = await ask(kit, t, "xyz ka rate");
  assert.equal(none.reply.en, "No rate for that yet.");
  assert.ok(none.community?.kind === "rate" && none.community.rate === null);

  const jobs = await ask(kit, t, "Mere paas ke khule kaam?");
  assert.ok(jobs.community?.kind === "jobs" && jobs.community.rows.length === 2);
  assert.ok(!JSON.stringify(jobs).includes("Kapoor"), "no customer name");
  assert.ok(jobs.community.rows.some((r) => r.by === "Salim Shaikh" && r.extra === "today"));

  const parts = await ask(kit, t, "Compressor kiske paas hai?");
  assert.ok(parts.community?.kind === "parts");
  assert.equal(parts.community.rows[0]?.by, "Ravi Kadam");
  assert.equal(parts.community.rows[0]?.phone, "9999900002");
  assert.equal(parts.community.rows[0]?.extra, "₹6,200");
  await kit.db.query(
    `UPDATE community_member SET show_phone = false WHERE user_id = (SELECT id FROM "user" WHERE phone = '9999900002')`,
  );
  const hidden = await ask(kit, t, "who has a compressor");
  assert.ok(hidden.community?.kind === "parts" && hidden.community.rows[0]?.phone === null);

  // kept in the chat and read back with its card
  const msgs = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: "/api/ask",
        headers: { authorization: `Bearer ${t}` },
      })
    ).body,
  ).messages as { community?: { kind: string } }[];
  assert.ok(msgs.some((m) => m.community?.kind === "parts"));

  // the manager sees the open jobs of other members too; the money logic still answers money
  const m = await kit.login(...MEENA);
  const mj = await ask(kit, m, "open jobs near me");
  assert.ok(mj.community?.kind === "jobs");
  const money = await ask(kit, t, "Pichhle mahine kitna kamaya?");
  assert.equal(money.community, undefined);
  assert.equal(money.result?.kind, "figures");
});
