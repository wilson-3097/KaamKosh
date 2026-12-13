// Mentor-demo fixes: each test is a sentence that failed on stage.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";
import { moneySaid, readingsOf } from "./moneyGuard.ts";

after(closeTestDb);

test("manager: a new job names its customer mid-sentence or with 's", async () => {
  const kit = await makeKit({ seed: "all" });
  const tk = await kit.login("9000000002", "222222");
  for (const [text, who] of [
    ["Raju ko do, Dhingra ji ki Hector, self start nahi ho raha, naya job", "Dhingra ji"],
    [
      "New job, Faisal ji's Venue, self start not working, give it to Raju, due tomorrow",
      "Faisal ji",
    ],
  ] as const) {
    const r = await kit.say(tk, { text, screen: "home" });
    assert.equal(r.card?.kind, "saved", text);
    assert.match(r.reply?.en ?? "", new RegExp(who));
  }
});

test("hero sentence in English: per-item parts, one charge, pending asks nothing", () => {
  const said = moneySaid(
    "At Vinod ji's: fan parts 400, mixer 250, switch 60, geyser 900, I will charge 2500, payment pending",
  );
  assert.deepEqual(readingsOf(said, "Vinod ji", ""), []);
});
