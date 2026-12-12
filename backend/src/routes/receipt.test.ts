// Every reply carries a receipt: what happened, what changed, success or failure, why, and what to do next.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
const IMRAN = ["9000000001", "111111"] as const;
const RAJU = ["9000000003", "333333"] as const;

test("a saved sentence says what was saved, what changed, and what to do next", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, {
    text: "Michael ke ghar TV ke 1000, fans ke 500, tube light ke 200 lagenge",
  });
  const rc = r.receipt;
  assert.ok(rc);
  assert.equal(rc.status, "saved");
  assert.equal(rc.ok, true);
  assert.equal(rc.saved, true);
  assert.equal(rc.reason, null);
  assert.equal(rc.items.length, 3);
  assert.equal(rc.money?.total, 1700);
  assert.ok(rc.changes.some((c) => c.field === "amount" && c.to === 1700));
  assert.ok(rc.created.some((c) => c.type === "items"));
  assert.ok(rc.next.some((n) => n.action === "undo"));
  assert.ok(rc.next.some((n) => n.action === "open_job"));
  assert.ok(
    rc.next.some((n) => n.action === "say"),
    "a due balance asks to say when it is received",
  );
});

test("a failure says why and what to do", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, { text: "xyz abc" });
  assert.equal(r.receipt?.status, "failed");
  assert.equal(r.receipt?.ok, false);
  assert.equal(r.receipt?.saved, false);
  assert.equal(r.receipt?.reason?.code, "not_understood");
  assert.ok((r.receipt?.next.length ?? 0) >= 1);
});

test("a technician told 'only the manager' gets the reason and who to ask", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const r = await kit.say(t, { text: "sab theek hai" });
  assert.equal(r.receipt?.ok, false);
  assert.equal(r.receipt?.reason?.code, "not_allowed");
  assert.ok(r.receipt?.next.some((n) => n.action === "ask_manager"));
});

test("a question that needs a choice has ok null and the choices as next actions", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const r = await kit.say(t, { text: "Sharma ji ka kaam ho gaya" });
  if (r.card?.kind === "question") {
    assert.equal(r.receipt?.status, "needs_input");
    assert.equal(r.receipt?.ok, null);
    assert.ok(r.receipt?.next.every((n) => n.action === "choose"));
  } else assert.ok(r.receipt, "every reply has a receipt");
});

test("a held sentence is a receipt with commit and cancel, and nothing saved", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, { text: "Sharma ji ka MCB badla, 450 liye", hold: "true" });
  assert.equal(r.receipt?.status, "held");
  assert.equal(r.receipt?.saved, false);
  assert.deepEqual(
    r.receipt?.next.slice(0, 2).map((n) => n.action),
    ["commit", "cancel"],
  );
});

test("an undo and a read also carry receipts", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  await kit.say(t, { text: "Sharma ji ka MCB badla, 450 liye" });
  const u = await kit.say(t, { text: "undo" });
  assert.equal(u.receipt?.status, "done");
  assert.ok(u.receipt?.removed.length);
  const q = await kit.say(t, { text: "Sharma ji ke yahan pehle kya kiya tha?" });
  assert.equal(q.receipt?.status, "answered");
});
