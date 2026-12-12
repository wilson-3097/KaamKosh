// Regressions from the fake-microphone voice test (Dec 2026): what the speech engine and the rules got wrong.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import type { Auth } from "../routes/auth.ts";
import { sessionIdOf } from "../routes/auth.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { check } from "./checks.ts";
import { SOLO_CTX } from "./fixtures.ts";
import { inNahiOrder, readCorrection } from "./jobVoice.ts";
import { moneyWords } from "./moneyWords.ts";
import { nameKey, nearNames } from "./names.ts";
import { parse } from "./parser.ts";
import { claim, runSentence, type SayInput } from "./pipeline.ts";

after(closeTestDb);

let seq = 0;
async function shop(kit: Kit) {
  const token = sessionIdOf(await kit.login("9000000001", "111111")); // the session row id: tokens are stored hashed
  const row = (
    await kit.db.query<{ user_id: number; shop_id: number; role: Auth["role"] }>(
      `SELECT s.user_id, u.shop_id, u.role FROM session s JOIN "user" u ON u.id = s.user_id WHERE s.id = $1`,
      [token],
    )
  )[0];
  if (!row) throw new Error("no session");
  const auth: Auth = { sessionId: token, userId: row.user_id, shopId: row.shop_id, role: row.role };
  const deps: Deps = { db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch };
  return async (text: string, source: SayInput["source"] = "voice"): Promise<SayResponse> => {
    const input: SayInput = {
      text,
      screen: "home",
      source,
      jobId: null,
      create: false,
      clientId: `v${++seq}`,
      claimedAt: "",
    };
    const c = await claim(deps.db, auth.sessionId, input.clientId, auth.userId, deps.now());
    assert.equal(c.state, "run");
    return runSentence({ ...input, claimedAt: c.token }, auth, deps);
  };
}
const customerOf = async (kit: Kit, number: number) =>
  (
    await kit.db.query<{ name: string | null; total: number; paid: number }>(
      "SELECT c.name, j.total, j.paid FROM job j LEFT JOIN customer c ON c.id = j.customer_id WHERE j.number = $1 ORDER BY j.id DESC LIMIT 1",
      [number],
    )
  )[0];

test("a correction said 'no, it was X, not Y' sets X, in English and Tamil, in both readers", () => {
  assert.equal(inNahiOrder("No, it was 1000, not 500."), "nahi 500 nahi 1000");
  assert.equal(readCorrection("No, it was one thousand, not five hundred.")?.value, 1000);
  assert.equal(readCorrection("not 500, it was 1000")?.value, 1000);
  assert.equal(readCorrection("இல்லை, 500 இல்லை, ₹1000 தான்.")?.value, 1000);
  for (const t of [
    "No, it was one thousand, not five hundred.",
    "இல்லை, 500 இல்லை, ₹1000 தான்.",
    "ಇಲ್ಲ, 500 ಅಲ್ಲ, 1000 ಆಗಿತ್ತು",
  ]) {
    const u = parse(t, SOLO_CTX);
    assert.deepEqual([u.intent, u.correct?.value], ["correct", 1000], t);
  }
});

test("money received said in Tamil and Kannada is a payment", () => {
  for (const t of [
    "Suresh வீட்டு tube light மாட்டினேன், ₹750 பணம் வாங்கிவிட்டேன்.",
    "Suresh மாட்டினேன் ₹750 கொடுத்தார்",
    "ಸುರೇಶ್ ಅವರ ಹಣ ₹750 ತೆಗೆದುಕೊಂಡೆ",
  ])
    assert.equal(parse(t, SOLO_CTX).fields.payment, "received", t);
});

test("items with an amount each and money taken stay asked (Job 43): only a cost word settles them", () => {
  const x = moneyWords("Harish जी का Daiza, Element का 300, Waya का 150, मैंने 800 लिए।");
  const c = check(parse(x, SOLO_CTX), x, SOLO_CTX);
  assert.ok("u" in c && c.u.fields.amount === null);
  const y = moneyWords(
    "Harish ji ka geyser, element ka kharcha 300, wire ka kharcha 150, maine 800 liye.",
  );
  const d = check(parse(y, SOLO_CTX), y, SOLO_CTX);
  assert.ok("u" in d);
  assert.deepEqual([d.u.fields.amount, d.u.fields.parts_cost], [800, 450]);
});

test("a name with Babu after it is the customer, and a Bengali 'received' is not a name", async () => {
  const kit = await makeKit();
  const say = await shop(kit);
  await say("Suresh ji ka naya job", "typed");
  const r = await say("Suresh Babu-র tube light লাগালাম, ₹750 পেয়েছি।");
  assert.equal(r.card?.kind, "saved");
  assert.deepEqual(
    [(await customerOf(kit, 42))?.name, (await customerOf(kit, 42))?.paid],
    ["Suresh ji", 750],
  );
  assert.equal(nameKey("Ravi anna"), nameKey("Ravi"));
  assert.notEqual(nameKey("Babu"), "");
});

test("a spoken name that nearly fits a known customer is asked about, not made a new customer", async () => {
  assert.deepEqual(nearNames("Rana ji", ["Rane ji", "Suresh ji"]), ["Rane ji"]);
  assert.deepEqual(nearNames("Rane ji", ["Rane ji"]), []);
  const kit = await makeKit();
  const say = await shop(kit);
  const r = await say("Rana ji ka fan repair kiya, 500 rupaye");
  assert.equal(r.card?.kind, "question");
  assert.equal(r.reply?.en, "Did you mean Rane ji?");
  const count = await kit.db.query("SELECT 1 FROM customer WHERE name ILIKE 'Rana%'");
  assert.equal(count.length, 0);
});

test("a spoken job with no usable customer name saves nothing and asks who it is for", async () => {
  const kit = await makeKit();
  const say = await shop(kit);
  const before = (await kit.db.query("SELECT 1 FROM job")).length;
  const r = await say("fan repair 500 rupaye");
  assert.equal(r.card?.kind, "error");
  assert.equal(r.reply?.en, "Who is this job for? Say the name.");
  assert.equal((await kit.db.query("SELECT 1 FROM job")).length, before);
  // a clearly said new name is saved under it
  const named = await say("Harish Manan's fan repair, 500 rupees");
  assert.equal(named.card?.kind, "saved");
});

test("a spoken undo, in any script, takes the last change back; with none, it says so", async () => {
  const kit = await makeKit();
  const say = await shop(kit);
  assert.equal((await say("Andu.")).reply?.en, "Nothing to remove.");
  for (const word of ["Undo.", "આંદુ.", "पिछला वाला वापस ले लो।", "galti ho gayi, undo kar do"]) {
    const saved = await say("Wilson ji ka fan repair, 500 rupaye");
    assert.equal(saved.card?.kind, "saved", word);
    const undone = await say(word);
    assert.equal(undone.intent, "undo", word);
    assert.match(undone.reply?.en ?? "", /^Removed the last change/, word);
  }
});
