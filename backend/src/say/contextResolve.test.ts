// The conversation's subject (focus.ts): after a save, "unke yahan light lagayi 200 liye" is Mehta ji's, never
// "Who is this job for?". Pronouns in Hinglish, Hindi in Latin, Devanagari and English; a job page never asks who;
// a bare follow-up ("300 aur", "parts 200", "kal aaunga") goes to the job just touched; new work with no name is asked
// once ("For Mehta ji?") and "haan" saves it there. Per session, for FOCUS_MS, never another user's or shop's.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { CARRY_MS } from "./carry.ts";
import { FOCUS_MS, nameIn, pointsBack } from "./focus.ts";

after(closeTestDb);
const IMRAN = ["9000000001", "111111"] as const; // solo
const MEENA = ["9000000002", "222222"] as const; // manager of a team shop
const RAJU = ["9000000003", "333333"] as const; // technician in Meena's shop

const voice = (kit: Kit, t: string, text: string, more: Record<string, string> = {}) =>
  kit.say(t, { text, source: "voice", screen: "home", ...more });
const jobCount = async (kit: Kit) =>
  (await kit.db.query("SELECT 1 FROM job WHERE deleted_at IS NULL")).length;
const jobOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job : null);
const saved = (r: SayResponse) => {
  assert.equal(r.card?.kind, "saved", r.reply?.en);
  return jobOf(r) as NonNullable<ReturnType<typeof jobOf>>;
};
const works = async (kit: Kit, jobId: number) =>
  (
    await kit.db.query<{ w: string | null }>(
      "SELECT coalesce(work_done, '') AS w FROM job_update WHERE job_id = $1 ORDER BY id",
      [jobId],
    )
  ).map((r) => r.w ?? "");

const FIRST = "Mehta ji ke yahan motor theek kiya 500 liye";
const POINTED: [string, string, string][] = [
  ["Hinglish", "unke yahan light lagayi 200 liye", "light"],
  ["Hinglish uska", "uske yahan switch badla 200", "switch"],
  ["Hindi in Latin", "unhi ke yahan light lagayi, do sau liye", "light"],
  ["same customer", "same customer, fan lagaya 200", "fan"],
  ["aur ek kaam", "ek aur kaam kiya, fan lagaya 200", "fan"],
  ["Devanagari", "उनके यहाँ लाइट लगाई 200 लिए", "लाइट"],
  ["Devanagari isi", "इसी के यहाँ पंखा लगाया 200", "fan|पंखा"],
  ["English their", "fixed their light, 200 received", "light"],
  ["English them", "charged them 200 for the light", "light"],
];
for (const [kind, then, word] of POINTED)
  test(`${kind}: '${then}' after a save is the same customer's job, not 'Who is this job for?'`, async () => {
    const kit = await makeKit({ seed: "all" });
    const t = await kit.login(...IMRAN);
    const a = saved(await voice(kit, t, FIRST));
    const count = await jobCount(kit);
    const b = saved(await voice(kit, t, then));
    assert.equal(b.id, a.id, "today's job of Mehta ji, as when the name is said");
    assert.equal(b.total, 700);
    assert.equal(await jobCount(kit), count);
    const said = (await works(kit, a.id)).at(-1) ?? "";
    assert.match(said, new RegExp(word, "iu"));
    // the pointing words are not saved as the work
    assert.doesNotMatch(
      said,
      /\b(?:unke|uske|unhi|same customer|their|them|ek aur kaam)\b|उनके|इसी/iu,
    );
  });

test("read back, then save (hold): the pronoun after a held draft lands on that draft's job", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const count = await jobCount(kit);
  const a = await voice(kit, t, FIRST, { hold: "true" });
  assert.ok(a.held, "the first sentence is read back, not saved yet");
  const b = await voice(kit, t, "unke yahan light lagayi 200 liye", { hold: "true" });
  assert.ok(b.held, b.reply?.en);
  const yes = await voice(kit, t, "haan");
  const j = saved(yes);
  assert.equal(j.total, 700);
  assert.equal(await jobCount(kit), count + 1, "one job for both sentences");
});

test("a job page never asks who: a sentence with no name, or with a pronoun, is that job's", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  const page = { screen: "job", job_id: String(a.id) };
  const b = saved(await voice(kit, t, "light lagayi 200 liye", page));
  assert.equal(b.id, a.id);
  const c = saved(await voice(kit, t, "unke yahan fan lagaya 300", page));
  assert.equal(c.id, a.id);
  assert.equal(c.total, 1000);
});

test("the job open on screen is the focus: back on Home, 'unka' is that job's customer", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  // another customer's save, then Mehta ji's job opened and spoken on
  saved(await voice(kit, t, "Dubey ji ka TV theek kiya 300 liye"));
  await voice(kit, t, "fan bhi lagaya 100", { screen: "job", job_id: String(a.id) });
  const b = saved(await voice(kit, t, "unka switch bhi badla 50"));
  assert.equal(b.id, a.id);
});

test("minimal follow-ups after a save: '300 aur' adds, 'parts 200' sets the cost, 'kal aaunga' stays on the job", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  const count = await jobCount(kit);
  const more = saved(await voice(kit, t, "300 aur"));
  assert.deepEqual([more.id, more.total], [a.id, 800]);
  const parts = saved(await voice(kit, t, "parts 200"));
  assert.deepEqual([parts.id, parts.cost], [a.id, 200]);
  // a date alone is that job's, as "Mehta ji kal aaunga" is (no new job, never "Not understood")
  const later = saved(await voice(kit, t, "kal aaunga"));
  assert.equal(later.id, a.id);
  assert.equal(await jobCount(kit), count);
});

test("new work with no name after a save is asked once, Mehta ji offered; 'haan' saves it on that job", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  const q = await voice(kit, t, "light lagayi 200 liye");
  assert.equal(q.card?.kind, "question");
  assert.equal(q.reply?.en, "For Mehta ji?");
  const yes = saved(await voice(kit, t, "haan"));
  assert.deepEqual([yes.id, yes.total], [a.id, 700]);
});

test("asked 'For Mehta ji?', then another name: saved for that customer instead", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  await voice(kit, t, "light lagayi 200 liye");
  const b = await voice(kit, t, "Dubey ji");
  const j = saved(b);
  assert.notEqual(j.id, a.id);
  assert.match(b.reply?.en ?? "", /Dubey ji/);
  assert.equal(j.total, 200);
});

test("a tap on the offered job saves there too", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  const q = await voice(kit, t, "light lagayi 200 liye");
  const pick = q.card?.kind === "question" ? q.card.choices.find((c) => !c.create) : undefined;
  assert.equal(pick?.job_id, a.id);
  const d = await kit.say(t, {
    text: pick?.text ?? "",
    source: "choice",
    screen: "home",
    job_id: String(pick?.job_id),
  });
  assert.equal(saved(d).total, 700);
});

test("expiry: the focus outlives the 2-minute carry but not FOCUS_MS", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  kit.clock.advance(CARRY_MS + 60_000);
  const b = saved(await voice(kit, t, "unke yahan light lagayi 200 liye"));
  assert.equal(b.id, a.id);
  kit.clock.advance(FOCUS_MS + 1000);
  const c = await voice(kit, t, "unke yahan fan lagaya 300");
  assert.equal(c.reply?.en, "Who is this job for? Say the name.");
});

test("no carry across users or shops: another login's pronoun reaches nobody's job", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const imran = await kit.login(...IMRAN);
  saved(await voice(kit, imran, FIRST));
  const count = await jobCount(kit);
  // the same shop's technician, and a manager of another shop: neither has Imran's focus
  for (const t of [meena, raju]) {
    const r = await voice(kit, t, "unke yahan light lagayi 200 liye");
    assert.notEqual(r.card?.kind, "saved", r.reply?.en);
  }
  // Imran on a second phone (another session) starts clean too
  const second = await kit.login(...IMRAN);
  const r = await voice(kit, second, "unke yahan light lagayi 200 liye");
  assert.equal(r.reply?.en, "Who is this job for? Say the name.");
  assert.equal(await jobCount(kit), count);
});

test("a team shop: Meena's pronoun goes to her focus job, not Raju's", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const m = await voice(kit, meena, "Sharma ji ki Swift ka brake pad badla 1500");
  const mj = saved(m);
  const r = await voice(kit, raju, "unki gaadi ka oil badla 400");
  assert.ok(jobOf(r)?.id !== mj.id, "Raju's sentence never lands on Meena's focus");
  kit.clock.advance(CARRY_MS + 1000); // past the team 2-minute rule: the focus alone decides
  const b = saved(await voice(kit, meena, "unki gaadi ka oil badla 400"));
  assert.equal(b.id, mj.id);
});

test("with nobody to point at, 'unhi ke yahan' asks who and makes no customer 'unhi'", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const count = await jobCount(kit);
  const r = await voice(kit, t, "unhi ke yahan light lagayi 200 liye");
  assert.equal(r.reply?.en, "Who is this job for? Say the name.");
  assert.equal(await jobCount(kit), count);
});

test("pointer words: found and replaced by the name; plain words are not pointers", () => {
  assert.equal(nameIn("unke yahan light lagayi", "Mehta ji"), "Mehta ji ke yahan light lagayi");
  assert.equal(nameIn("uska bill 800 kar do", "Mehta ji"), "Mehta ji ka bill 800 kar do");
  assert.equal(nameIn("उनके यहाँ लाइट", "Mehta ji"), "Mehta ji के यहाँ लाइट");
  assert.equal(nameIn("fixed their light", "Mehta ji"), "fixed Mehta ji's light");
  for (const plain of [
    "wahi problem phir se",
    "there is a leak",
    "same problem",
    "isse pehle",
    "Sundar ji",
  ])
    assert.equal(pointsBack(plain), false, plain);
});

// ---------------------------------------------------------------- browser-run fixes (12 Dec): money asked, never guessed

for (const said of [
  "Kapadia ji ke yahan geyser theek kiya",
  "Sharma ji ke yahan pankha theek kiya",
]) {
  test(`a new job with work but no amount is asked for its amount, not saved: '${said}'`, async () => {
    const kit = await makeKit({ seed: "all" });
    const t = await kit.login(...IMRAN);
    const count = await jobCount(kit);
    const a = await voice(kit, t, said, { hold: "true" });
    assert.equal(a.reply?.en, "How much for this work? Say the amount.");
    assert.equal(a.receipt?.reason?.code, "no_amount");
    assert.ok(!a.held);
    assert.equal(await jobCount(kit), count, "nothing saved");
    // the figure said next completes that job
    const b = saved(await voice(kit, t, "500"));
    assert.equal(b.total, 500);
    assert.match((await voice(kit, t, "undo")).reply?.en ?? "", /Removed/);
  });
}

test("two bare figures side by side ('500 600') are asked about; the one said next is the bill", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const count = await jobCount(kit);
  const a = await voice(kit, t, "Mehta ji ke yahan motor theek kiya 500 600");
  assert.equal(a.receipt?.reason?.code, "two_amounts");
  assert.equal(await jobCount(kit), count);
  assert.equal(saved(await voice(kit, t, "600")).total, 600);
});

test("work added to a customer's job of today needs no amount (as before)", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = saved(await voice(kit, t, FIRST));
  const b = saved(await voice(kit, t, "Mehta ji ke yahan switch bhi badla"));
  assert.deepEqual([b.id, b.total], [a.id, 500]);
});

test("'Did you mean Rane ji?' answered 'nahi, Nair ji': Nair ji, with the work and the amount said before", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(kit, t, "Rana ji ka fan repair kiya, 500 rupaye");
  assert.equal(a.reply?.en, "Did you mean Rane ji?");
  const b = await voice(kit, t, "nahi, Nair ji");
  assert.equal(saved(b).total, 500);
  assert.match(b.reply?.en ?? "", /^Saved for Nair ji: work done, ₹500/);
});

test("'haan sahi hai' to the loss question saves as said, never asks again", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const a = await voice(kit, t, "Sharma ji ka fan theek kiya, parts 3000, bill 1000");
  assert.equal(a.card?.kind, "question");
  const b = saved(await voice(kit, t, "haan sahi hai"));
  assert.deepEqual([b.total, b.cost], [1000, 3000]);
});

test("a bare 'haan' after the question timed out is not the old sentence run again", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  await voice(kit, t, "Sharma ji ka fan theek kiya, parts 3000, bill 1000");
  kit.clock.advance(61_000);
  const b = await voice(kit, t, "haan");
  assert.notEqual(b.card?.kind, "question", b.reply?.en);
  assert.notEqual(b.card?.kind, "saved", b.reply?.en);
});

test("small work billed tens of thousands with no history is asked about ('bulb badla 90000')", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const count = await jobCount(kit);
  const a = await voice(kit, t, "Bose ji ka bulb badla 90000");
  assert.equal(a.card?.kind, "question");
  assert.equal(a.reply?.en, "Bill ₹90,000 for this work: is that right?");
  assert.equal(await jobCount(kit), count);
  // an ordinary bill for the same work is saved as said
  saved(await voice(kit, t, "Bose ji ka bulb badla 900"));
});

test("labour said as a cost is read back as labour, not parts", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const r = await voice(kit, t, "Mehta ji ke yahan wiring ki, labour 500, bill 2000");
  assert.match(r.reply?.en ?? "", /₹500 labour\./);
  assert.doesNotMatch(r.reply?.en ?? "", /parts/);
  assert.match(r.reply?.hi ?? "", /मज़दूरी 500/);
});

test("Edit pauses a held draft: the sweep does not save it, and a pause after a save answers as it stands", async () => {
  const { sweepHeld, HELD_SWEEP_MS } = await import("./pipeline.ts");
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...IMRAN);
  const count = await jobCount(kit);
  const a = await voice(kit, t, FIRST, { hold: "true" });
  const id = a.held?.id as string;
  const pause = () =>
    kit.app.inject({
      method: "POST",
      url: `/api/held/${id}/pause`,
      headers: { authorization: `Bearer ${t}` },
    });
  kit.clock.advance(HELD_SWEEP_MS - 2000);
  assert.deepEqual((await pause()).json(), { status: "paused", sweep_after_ms: HELD_SWEEP_MS });
  kit.clock.advance(HELD_SWEEP_MS - 2000); // past the first deadline, within the paused one
  const deps = { db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch } as never;
  assert.equal(await sweepHeld(deps), 0);
  assert.equal(await jobCount(kit), count, "not saved while paused");
  kit.clock.advance(3000);
  assert.equal(await sweepHeld(deps), 1, "saved once the pause runs out");
  assert.equal((await pause()).json().status, "committed");
});
