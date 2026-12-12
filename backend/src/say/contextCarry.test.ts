// A follow-up is read with the sentences before it (carry.ts): "Dubey ji ka TV theek kiya" not understood, then
// "TV theek karne ke 500" is one job of Dubey ji, never "Who is this job for?" again. Per session, for two minutes.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { CARRY_MS, joinTurns } from "./carry.ts";
import { SOLO_CTX } from "./fixtures.ts";

after(closeTestDb);
const IMRAN = ["9000000001", "111111"] as const; // solo

const voice = (kit: Kit, t: string, text: string, more: Record<string, string> = {}) =>
  kit.say(t, { text, source: "voice", screen: "home", ...more });
const newest = async (kit: Kit) =>
  (
    await kit.db.query<{ id: number; name: string | null; total: number; jobs: number }>(
      `SELECT j.id, c.name, j.total, (SELECT count(*) FROM job WHERE deleted_at IS NULL)::int AS jobs
         FROM job j LEFT JOIN customer c ON c.id = j.customer_id WHERE j.deleted_at IS NULL ORDER BY j.id DESC LIMIT 1`,
    )
  )[0];
const jobCount = async (kit: Kit) =>
  (await kit.db.query("SELECT 1 FROM job WHERE deleted_at IS NULL")).length;
const saved = (r: SayResponse) => assert.equal(r.card?.kind, "saved", r.reply?.en);

const DUBEY: [string, string, string][] = [
  ["Hinglish", "Dubey ji ka TV repair kiya", "TV repair ke 500"],
  ["Hindi in Latin", "dubey ji ka tv theek kiya", "tv theek karne ke paanch sau"],
  ["Devanagari", "दुबे जी का टीवी ठीक किया", "टीवी ठीक करने के 500"],
  ["English", "Dubey ji, repaired the TV", "500 for the TV repair"],
];
for (const [lang, first, then] of DUBEY)
  test(`${lang}: not understood, then the amount: one job of Dubey ji at 500`, async () => {
    const kit = await makeKit({ seed: "all" });
    const t = await kit.login(...IMRAN);
    const before = await jobCount(kit);
    const a = await voice(kit, t, first);
    assert.equal(a.card?.kind, "error", "the first sentence alone is not a job");
    const b = await voice(kit, t, then);
    saved(b);
    const j = await newest(kit);
    assert.match(j?.name ?? "", /dubey|दुबे/i);
    assert.equal(Number(j?.total), 500);
    assert.equal(await jobCount(kit), before + 1);
  });

test("'Who is this job for?', then only the name: the work and the amount said before are saved", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(kit, t, "tv theek kiya 500 rs");
  assert.equal(a.reply?.en, "Who is this job for? Say the name.");
  const b = await voice(kit, t, "Dubey ji");
  saved(b);
  assert.equal(b.reply?.en, "Saved for Dubey ji: work done, ₹500 charged, received.");
});

test("a follow-up that changes only the amount keeps the customer, the work and the parts cost", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  // a bill far above the parts cost is asked about first (amountSense)
  const a = await voice(kit, t, "Sharma ji ka fan theek kiya, parts 300, bill 100000");
  assert.equal(a.card?.kind, "question", a.reply?.en);
  const b = await voice(kit, t, "nahi bill 1000 tha");
  saved(b);
  const job = b.card?.kind === "saved" ? b.card.job : null;
  assert.match(b.reply?.en ?? "", /^Sharma ji/);
  assert.equal(job?.total, 1000);
  assert.equal(job?.cost, 300);
});

test("money-guard question ('Which is right?'), then the bill: saved for the customer said before", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(
    kit,
    t,
    "Sharma ji ke ghar TV aur pankha theek kiya, TV ke 200, pankhe ke 400 aur maine unse 1000 liye",
  );
  assert.equal(a.card?.kind, "question", a.reply?.en);
  const b = await voice(kit, t, "bill 600 tha");
  saved(b);
  // Sharma ji's bill, set (a set word), never "Who is this job for?" nor another customer's job
  assert.match(b.reply?.en ?? "", /^Sharma ji.*₹600/);
});

test("'Did you mean Rane ji?': the name said again, or a tap after a new amount, keeps the work", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(kit, t, "Rana ji ka fan repair kiya, 500 rupaye");
  assert.equal(a.reply?.en, "Did you mean Rane ji?");
  const b = await voice(kit, t, "Rane ji");
  saved(b);
  assert.match(b.reply?.en ?? "", /Rane ji.*₹500/);

  const kit2 = await makeKit({ seed: "all" });
  const t2 = await kit2.login(...IMRAN);
  await voice(kit2, t2, "Rana ji ka fan repair kiya, 500 rupaye");
  const c = await voice(kit2, t2, "nahi 600");
  assert.equal(c.reply?.en, "Did you mean Rane ji?", "still the same question, now with 600");
  const pick = c.card?.kind === "question" ? c.card.choices.find((x) => !x.create) : undefined;
  assert.ok(pick?.job_id);
  const d = await kit2.say(t2, {
    text: pick.text,
    source: "choice",
    screen: "home",
    job_id: String(pick.job_id),
  });
  saved(d);
  assert.match(d.reply?.en ?? "", /₹600/);
});

test("saved with no amount ('Amount not understood'): the figure said next is that job's bill, no new job", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(kit, t, "Dutta ji ke yahan fan ke 500 lage, TV ke 1000, mixer ke 100 lage");
  assert.match(a.reply?.en ?? "", /Amount not understood/);
  const id = (await newest(kit))?.id;
  const count = await jobCount(kit);
  const b = await voice(kit, t, "1600 liye");
  saved(b);
  const j = await newest(kit);
  assert.equal(j?.id, id);
  assert.equal(Number(j?.total), 1600);
  assert.equal(await jobCount(kit), count);
});

test("held read-back of a follow-up commits with the same context", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  await voice(kit, t, "dubey ji ka tv theek kiya");
  const b = await voice(kit, t, "tv theek karne ke 500", { hold: "true" });
  assert.ok(b.held, b.reply?.en);
  const res = await kit.app.inject({
    method: "POST",
    url: `/api/held/${b.held?.id}/commit`,
    headers: { authorization: `Bearer ${t}` },
  });
  assert.equal(JSON.parse(res.body).status, "committed");
  const j = await newest(kit);
  assert.match(j?.name ?? "", /dubey/i);
  assert.equal(Number(j?.total), 500);
});

test("after two minutes the earlier sentence is forgotten", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  await voice(kit, t, "tv theek kiya 500 rs");
  kit.clock.advance(CARRY_MS + 1000);
  const b = await voice(kit, t, "Dubey ji");
  assert.equal(b.card?.kind, "error");
});

test("another user never reads this user's conversation", async () => {
  const kit = await makeKit({ seed: "all" });
  const a = await kit.login(...IMRAN);
  await voice(kit, a, "tv theek kiya 500 rs");
  const other = await kit.login("9000000003", "333333");
  const b = await voice(kit, other, "Dubey ji");
  assert.notEqual(b.card?.kind, "saved", b.reply?.en);
  // and a second phone of the same login is a session of its own
  const again = await kit.login(...IMRAN);
  assert.equal((await voice(kit, again, "Dubey ji")).card?.kind, "error");
});

test("a save, a stop or a job-page sentence ends the conversation", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  await voice(kit, t, "tv theek kiya 500 rs");
  await voice(kit, t, "Dubey ji");
  // the save ended it: a name alone is not read with the old words again
  assert.equal((await voice(kit, t, "Sharma ji")).card?.kind, "error");
  await voice(kit, t, "tv theek kiya 500 rs");
  await voice(kit, t, "ruko");
  assert.equal((await voice(kit, t, "Dubey ji")).card?.kind, "error");
  await voice(kit, t, "tv theek kiya 500 rs");
  const id = (await newest(kit))?.id;
  await kit.say(t, { text: "kaam ho gaya", source: "voice", screen: "job", job_id: String(id) });
  assert.equal((await voice(kit, t, "Dubey ji")).card?.kind, "error");
});

test("a new sentence about another customer is read alone", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  await voice(kit, t, "Dubey ji ka TV theek kiya 500 rs, parts 200 baaki dubey ji ke 300", {});
  const before = await jobCount(kit);
  await voice(kit, t, "dubey ji ka tv");
  const b = await voice(kit, t, "Sharma ji ka fan theek kiya");
  assert.notEqual(b.reply?.en ?? "", "");
  assert.doesNotMatch(b.reply?.en ?? "", /dubey/i);
  assert.ok((await jobCount(kit)) >= before);
});

test("prev_turn must be the turn that left the conversation; prev_transcript is never read", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await kit.sayRaw(t, {
    client_id: "turn-1",
    text: "tv theek kiya 500 rs",
    source: "voice",
    screen: "home",
  });
  assert.equal(a.status, 200);
  // a made-up earlier sentence from the app is not believed
  const lie = await kit.sayRaw(t, {
    text: "Dubey ji",
    source: "voice",
    screen: "home",
    prev_turn: "not-mine",
    prev_transcript: "Dubey ji ka AC lagaya 90000",
  });
  assert.equal((lie.body as SayResponse).card?.kind, "error");
  // the right turn: the server's own words of it are read (the carry went with the failed answer above, so this
  // is read back from the request log of this session)
  const ok = await kit.sayRaw(t, {
    text: "Dubey ji",
    source: "voice",
    screen: "home",
    prev_turn: "turn-1",
    prev_transcript: "anything",
  });
  const body = ok.body as SayResponse;
  assert.equal(body.card?.kind, "saved", body.reply?.en);
  assert.equal(body.reply?.en, "Saved for Dubey ji: work done, ₹500 charged, received.");
  const bad = await kit.sayRaw(t, { text: "Dubey ji", prev_turn: "" });
  assert.equal(bad.status, 400);
});

test("the model is given the earlier sentence and what the app said", async () => {
  const kit = await makeKit({ seed: "all", env: { LLM_API_KEY: "llm-test" } });
  const t = await kit.login(...IMRAN);
  const read = (intent: string, fields: Record<string, unknown>, who: string | null) => ({
    intent,
    target: {
      named: who !== null,
      job_number: null,
      ref: null,
      alternatives: [],
      customer_said: who,
      place_said: null,
      vehicle_said: null,
      plate_last4: null,
    },
    fields: {
      complaint: null,
      diagnosis: null,
      work_done: null,
      parts: [],
      needs: null,
      amount: null,
      amount_kind: null,
      parts_cost: null,
      payment: null,
      status: null,
      due: null,
      assignee_said: null,
      ...fields,
    },
    correct: null,
    count_type: null,
  });
  let next = read("unknown", {}, null);
  kit.respond(
    () =>
      new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(next) } }] })),
  );
  const a = await voice(kit, t, "tv theek kiya 500 rs");
  assert.equal(a.card?.kind, "error");
  // the model reads the follow-up with its context: the name now, the rest from before
  next = read(
    "update_job",
    { work_done: "tv theek kiya", amount: 500, amount_kind: "charged" },
    "Dubey ji",
  );
  const b = await voice(kit, t, "Dubey ji");
  const sent = JSON.parse(String(kit.calls.at(-1)?.init?.body ?? "{}"));
  const user = JSON.parse(
    sent.messages?.find((m: { role: string }) => m.role === "user")?.content ?? "{}",
  );
  assert.deepEqual(user.earlier, ["tv theek kiya 500 rs"]);
  assert.match(user.app_asked ?? "", /Who is this job for/);
  saved(b);
  assert.equal(Number((await newest(kit))?.total), 500);
});

test("joinTurns: a figure said again replaces the earlier one; a cost not said again stays", () => {
  assert.equal(
    joinTurns(["dubey ji ka tv theek kiya 500, parts 200"], "600", SOLO_CTX),
    "dubey ji ka tv theek kiya, parts 200. 600",
  );
  assert.equal(
    joinTurns(["dubey ji ka tv theek kiya"], "tv theek karne ke 500", SOLO_CTX),
    "dubey ji ka tv theek kiya. tv theek karne ke 500",
  );
});
