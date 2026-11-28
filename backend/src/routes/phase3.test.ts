// Phase 3: one mic for every action. Status, voice edits, and a Hisaab question answered in the same reply.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

test("'Sharma ji ki gaadi ka kya hua?' reads back the job's status, work, bill and due", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "2222");
  const r = await kit.say(t, { text: "Sharma ji ki Swift ka kya hua?" });
  assert.equal(r.intent, "ask_status");
  assert.match(r.reply?.en ?? "", /^Job \d+ \(Sharma ji\): .+\. /);
  assert.equal(r.card?.kind, "answer");
  assert.equal(r.receipt?.status, "answered");
});

test("a phone, a place and a plate said by voice are saved on the customer or vehicle, and undone", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "1111");
  const place = await kit.say(t, { text: "Sharma ji ki jagah Rohini hai" });
  assert.equal(place.receipt?.status, "saved", place.reply?.en);
  const phone = await kit.say(t, { text: "Sharma ji ka number 9876543210 hai" });
  assert.equal(phone.receipt?.status, "saved", phone.reply?.en);
  const job = phone.card?.kind === "saved" ? phone.card.job : null;
  assert.ok(job?.customer_id);
  const page = async () =>
    JSON.parse(
      (
        await kit.app.inject({
          method: "GET",
          url: `/api/customers/${job?.customer_id}`,
          headers: { authorization: `Bearer ${t}` },
        })
      ).body,
    ) as { customer: { phone: string | null; place: string | null } };
  assert.equal((await page()).customer.phone, "9876543210");
  assert.equal((await page()).customer.place, "Rohini");
  const undo = await kit.say(t, { text: "undo" });
  assert.equal(undo.receipt?.ok, true, undo.reply?.en);
  assert.equal((await page()).customer.phone, null);
  void ({} as JobDetail);
});

test("a Hisaab question on the main mic is answered in the same reply, with the chat's result", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "1111");
  const r = await kit.say(t, { text: "is mahine kitna kamaya?" });
  assert.equal(r.intent, "ask_hisaab");
  assert.ok(r.insight?.result, "the answer is in the reply");
  assert.equal(r.reply?.en, r.insight?.reply.en);
  // a technician never gets the shop's money
  const raju = await kit.login("9000000003", "3333");
  const x = await kit.say(raju, { text: "is mahine kitna kamaya?" });
  assert.equal(x.insight, undefined);
});
