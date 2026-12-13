import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { closeTestDb, IST_NOON, makeKit } from "../testkit.ts";
import { communityCommand } from "./communityVoice.ts";

after(closeTestDb);

test("commands are read by rules", () => {
  for (const [q, want] of [
    ["main aaj free hoon", { kind: "free", free: true }],
    ["aaj khaali hoon", { kind: "free", free: true }],
    ["I am free today", { kind: "free", free: true }],
    ["ab busy hoon", { kind: "free", free: false }],
    ["1.5 ton compressor chahiye", { kind: "ask", text: "1.5 ton compressor chahiye" }],
    ["mujhe MCB chahiye aaj", { kind: "ask", text: "MCB chahiye aaj" }],
    ["I need a 1.5 ton compressor", { kind: "ask", text: "1.5 ton compressor needed" }],
    ["mere paas inverter hai, 6000", { kind: "have", text: "inverter", price: "₹6,000" }],
    ["I have a geyser", { kind: "have", text: "geyser", price: null }],
    ["Sharma ji ko compressor chahiye", null],
    ["Sharma ji ka bill 3000", null],
  ] as const)
    assert.deepEqual(communityCommand(q), want, q);
  assert.equal(communityCommand("Deshmukh ji ka kaam de do")?.kind, "offer");
  assert.equal(communityCommand("offer my Deshmukh job")?.kind, "offer");
  assert.equal(communityCommand("geyser wala kaam main le lunga")?.kind, "take");
  assert.equal(communityCommand("I can take the geyser job")?.kind, "take");
});

test("on the Community screen the commands write; elsewhere they are job sentences", async () => {
  const kit = await makeKit({ at: IST_NOON, seed: "all" });
  const t = await kit.login("9000000001", "111111");
  const say = (text: string, screen = "community", token = t) =>
    kit.say(token, { client_id: randomUUID(), text, screen, source: "typed" });
  const n = async (sql: string) => Number((await kit.db.query<{ n: number }>(sql))[0]?.n);

  const free = await say("main aaj free hoon");
  assert.equal(free.card?.kind, "done");
  assert.equal(free.reply?.en, "Marked free today");
  assert.equal(
    await n(
      "SELECT count(*) AS n FROM community_member WHERE free_on IS NOT NULL AND sample = false",
    ),
    1,
  );
  assert.equal((await say("ab busy hoon")).reply?.en, "Marked not free");

  const ask = await say("1.5 ton compressor chahiye");
  assert.equal(ask.reply?.en, "Posted: 1.5 ton compressor chahiye");
  assert.equal(
    await n("SELECT count(*) AS n FROM community_post WHERE text = '1.5 ton compressor chahiye'"),
    1,
  );

  const have = await say("mere paas MCB 16A hai, 300");
  assert.equal(have.reply?.en, "Posted: MCB 16A, ₹300");
  assert.equal(
    await n(
      "SELECT count(*) AS n FROM community_post WHERE kind='part_have' AND price_text = '₹300'",
    ),
    1,
  );

  // a question is answered (open_chat card + spoken reply), nothing written
  const q = await say("MCB ka bhaav kya hai");
  assert.equal(q.card?.kind, "open_chat");
  assert.match(q.reply?.en ?? "", /MCB 32A/);

  // offer: nothing matches -> asks, no post; one match -> posted
  const before = await n("SELECT count(*) AS n FROM community_post WHERE kind='job_offer'");
  const none = await say("zzzz ka kaam offer karo");
  assert.equal(none.card?.kind, "error");
  assert.equal(await n("SELECT count(*) AS n FROM community_post WHERE kind='job_offer'"), before);
  const mine = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: "/api/community",
        headers: { authorization: `Bearer ${t}` },
      })
    ).body,
  ).my_open_jobs as { customer: string }[];
  const one = mine.find(
    (j) => j.customer && mine.filter((x) => x.customer === j.customer).length === 1,
  );
  assert.ok(one, "a uniquely named open job");
  const word = one.customer.split(" ")[0] as string;
  const off = await say(`${word} ka kaam offer karo`);
  assert.equal(off.card?.kind, "done", JSON.stringify(off));
  assert.match(off.reply?.en ?? "", /^Offered: /);

  // take: Imran takes Salim's geyser job; the customer is shown to the taker
  const took = await say("geyser wala kaam main le lunga");
  assert.equal(took.reply?.en, "You took: Geyser not heating. Customer: Kapoor ji");
  assert.equal((await say("geyser wala kaam main le lunga")).card?.kind, "error"); // taken now: nothing matches

  // a technician cannot offer or take
  const raju = await kit.login("9000000003", "333333");
  const tk = await say("geyser wala kaam main le lunga", "community", raju);
  assert.equal(tk.card?.kind, "error");
  assert.equal((await say("kisi ko kya chahiye", "community", raju)).card?.kind, "error");

  // off the Community screen these are job sentences, never community writes
  const posts = await n("SELECT count(*) AS n FROM community_post");
  const home = await say("Sharma ji ko compressor chahiye", "home");
  assert.notEqual(home.card?.kind, "done");
  await say("main aaj free hoon", "home");
  assert.equal(await n("SELECT count(*) AS n FROM community_post"), posts);
  assert.equal(
    await n(
      "SELECT count(*) AS n FROM community_member WHERE free_on IS NOT NULL AND sample = false",
    ),
    0,
  );
});
