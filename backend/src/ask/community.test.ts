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
  assert.equal(rate.community.rate.reports, 15); // the seeded 14 and Imran's own job
  assert.equal(rate.community.rate.verdict, "over"); // Imran paid more than the area high
  assert.ok(rate.reply.en.startsWith("Copper wire: ₹1,500-₹1,750 near you, 15 reports."));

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

test("wider questions are read in Latin, Devanagari and English", () => {
  for (const [q, k] of [
    ["एमसीबी का भाव", "rate"],
    ["एम सी बी का रेट क्या है", "rate"],
    ["em see bee ka rate", "rate"],
    ["कॉपर वायर का रेट", "rate"],
    ["तांबे का तार कितने का है", "rate"],
    ["गीजर का दाम", "rate"],
    ["पंखा रिपेयर का रेट", "rate"],
    ["MCB ka daam", "rate"],
    ["main kis part pe zyada de raha hoon", "over"],
    ["kaunsa part mehenga pad raha hai", "over"],
    ["where am I overpaying", "over"],
    ["mera rate kam hai kya", "under"],
    ["kis kaam ka rate badhana chahiye", "under"],
    ["am I undercharging", "under"],
    ["aaj koi kaam hai", "jobs"],
    ["electrician ka kaam hai kya", "jobs"],
    ["kaam chahiye", "jobs"],
    ["job available", "jobs"],
    ["kaun kaun se parts available hain", "parts"],
    ["MCB available hai", "parts"],
    ["compressor kahan milega", "parts"],
    ["aaj kaun free hai", "people"],
    ["kis ke paas time hai", "people"],
    ["mera kaam kisi ne liya kya", "mine"],
    ["did anyone take my job", "mine"],
    ["kisi ko kya chahiye", "asks"],
    ["who needs a part", "asks"],
  ] as const)
    assert.equal(communityKind(q), k, q);
});

test("Hisaab questions are never taken by the community rules", () => {
  for (const q of [
    "Is mahine kitna kamaya",
    "Kiska paisa baaki hai",
    "Pichhle hafte ka hisaab",
    "Kitna profit hua",
    "Kal kitne job hue",
    "Aaj kitne kaam hain",
    "Sharma ji ka kitna baaki hai",
    "Sabse zyada kharcha kis par hua",
    "Kaun sa customer zyada paisa deta hai",
    "Mera kaam kitna hua",
    "इस महीने कितना कमाया",
    "how much did I earn this month",
  ])
    assert.equal(communityKind(q), null, q);
});

test("people, mine, asks, over, under, parts list, and jobs by trade or day", async () => {
  const kit = await makeKit({ at: IST_NOON, seed: "all" });
  const t = await kit.login(...IMRAN);

  const rate = await ask(kit, t, "एमसीबी का भाव");
  assert.ok(rate.community?.kind === "rate" && rate.community.rate?.item === "MCB 32A");
  const geyser = await ask(kit, t, "गीजर का दाम");
  assert.ok(geyser.community?.kind === "rate" && geyser.community.rate?.item === "Geyser");

  const free = await ask(kit, t, "aaj kaun free hai");
  assert.ok(free.community?.kind === "people" && free.community.rows.length === 2);
  assert.ok(free.community.rows.some((r) => r.by === "Salim Shaikh" && r.text === "Electrician"));
  assert.ok(free.community.rows.every((r) => r.phone !== undefined));

  const empty = await ask(kit, t, "did anyone take my job");
  assert.ok(empty.community?.kind === "mine" && empty.community.rows.length === 0);

  const list = await ask(kit, t, "kaun kaun se parts available hain");
  assert.ok(list.community?.kind === "parts" && list.community.rows.length === 3);
  const asks = await ask(kit, t, "kisi ko kya chahiye");
  assert.ok(
    asks.community?.kind === "parts" && asks.community.rows[0]?.text.includes("Inverter battery"),
  );

  const over = await ask(kit, t, "main kis part pe zyada de raha hoon");
  assert.ok(over.community?.kind === "over");
  assert.ok(over.community.rows.some((r) => r.item === "Copper wire" && r.diff > 0));
  const under = await ask(kit, t, "am I undercharging");
  assert.ok(under.community?.kind === "under" && under.community.rows.every((r) => r.diff > 0));

  const plumber = await ask(kit, t, "plumber ka kaam hai kya");
  assert.ok(plumber.community?.kind === "jobs" && plumber.community.rows.length === 0);
  const elec = await ask(kit, t, "electrician ka kaam hai kya");
  assert.ok(elec.community?.kind === "jobs" && elec.community.rows.length === 1);
  const tomorrow = await ask(kit, t, "kal koi kaam hai");
  assert.ok(tomorrow.community?.kind === "jobs" && tomorrow.community.rows.length === 1);
  assert.equal(tomorrow.community.rows[0]?.by, "Ravi Kadam");

  // my offer, taken by Meena, shows its taker
  const mine = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: "/api/community",
        headers: { authorization: `Bearer ${t}` },
      })
    ).body,
  ).my_open_jobs as { job_id: number }[];
  const post = await kit.app.inject({
    method: "POST",
    url: "/api/community/posts",
    headers: { authorization: `Bearer ${t}` },
    payload: { kind: "job_offer", job_id: mine[0]?.job_id, text: "Fan fitting" },
  });
  assert.equal(post.statusCode, 200, post.body);
  const waiting = await ask(kit, t, "mera kaam kisi ne liya kya");
  assert.ok(waiting.community?.kind === "mine" && waiting.community.rows[0]?.extra === "waiting");
  const m = await kit.login(...MEENA);
  await kit.app.inject({
    method: "POST",
    url: `/api/community/posts/${(JSON.parse(post.body) as { id: number }).id}/take`,
    headers: { authorization: `Bearer ${m}` },
  });
  const taken = await ask(kit, t, "did anyone take my job");
  assert.ok(taken.community?.kind === "mine" && taken.community.rows[0]?.extra === "taken");
  assert.equal(taken.community.rows[0]?.by, "Meena");
});
