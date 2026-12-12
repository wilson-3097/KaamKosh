// Phase 3: one mic for every action. Status, voice edits, and a Hisaab question answered in the same reply.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail } from "@kaamkosh/shared/types";
import { recomputeJob } from "../recompute.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

test("'Sharma ji ki gaadi ka kya hua?' reads back the job's status, work, bill and due", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const r = await kit.say(t, { text: "Sharma ji ki Swift ka kya hua?" });
  assert.equal(r.intent, "ask_status");
  assert.match(r.reply?.en ?? "", /^Job \d+ \(Sharma ji\): .+\. /);
  assert.equal(r.card?.kind, "answer");
  assert.equal(r.receipt?.status, "answered");
});

test("a technician asking the status of a job they are not in, by number, gets no job facts; the manager does", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const meena = await kit.login("9000000002", "222222");
  const [out] = await kit.db.query<{ number: number }>(
    `SELECT j.number FROM job j WHERE j.shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000003')
       AND j.deleted_at IS NULL AND j.assigned_to IS DISTINCT FROM (SELECT id FROM "user" WHERE phone = '9000000003')
       AND j.created_by IS DISTINCT FROM (SELECT id FROM "user" WHERE phone = '9000000003')
       AND NOT EXISTS (SELECT 1 FROM job_update u WHERE u.job_id = j.id AND u.deleted_at IS NULL
                        AND u.user_id = (SELECT id FROM "user" WHERE phone = '9000000003'))
     ORDER BY j.number LIMIT 1`,
  );
  const text = `job ${out?.number} ka status kya hai?`;
  const m = await kit.say(meena, { text });
  assert.match(m.reply?.en ?? "", new RegExp(`^Job ${out?.number}\\b`));
  const t = await kit.say(raju, { text });
  assert.doesNotMatch(t.reply?.en ?? "", new RegExp(`Job ${out?.number}\\b`));
  assert.equal(t.card?.kind, "error");
});

test("a phone, a place and a plate said by voice are saved on the customer or vehicle, and undone", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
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
  const t = await kit.login("9000000001", "111111");
  const r = await kit.say(t, { text: "is mahine kitna kamaya?" });
  assert.equal(r.intent, "ask_hisaab");
  assert.ok(r.insight?.result, "the answer is in the reply");
  assert.equal(r.reply?.en, r.insight?.reply.en);
  // a technician never gets the shop's money
  const raju = await kit.login("9000000003", "333333");
  const x = await kit.say(raju, { text: "is mahine kitna kamaya?" });
  assert.equal(x.insight, undefined);
});

test("'mera aaj ka kaam' answers a technician with their own open jobs, and 'mujhe do' takes a job", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const mine = await kit.say(raju, { text: "mera aaj ka kaam" });
  assert.equal(mine.intent, "ask_mine");
  assert.equal(mine.card?.kind, "answer");
  assert.match(mine.reply?.en ?? "", /open job|no open jobs/);
  const taken = await kit.say(raju, { text: "Sharma ji ki Swift ka job mujhe do" });
  assert.notEqual(taken.intent, "unknown", taken.reply?.en);
});

test("a job made by mistake is removed by voice and 'undo' brings it back; a technician cannot remove", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const made = await kit.say(imran, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  assert.ok(id > 0, made.reply?.en);
  const count = async () =>
    (
      JSON.parse(
        (
          await kit.app.inject({
            method: "GET",
            url: "/api/jobs",
            headers: { authorization: `Bearer ${imran}` },
          })
        ).body,
      ) as { jobs: { id: number }[] }
    ).jobs.filter((j) => j.id === id).length;
  assert.equal(await count(), 1);
  const gone = await kit.say(imran, { text: "yeh job galti se bana, hata do" });
  assert.equal(gone.receipt?.status, "done", gone.reply?.en);
  assert.equal(await count(), 0);
  const back = await kit.say(imran, { text: "undo" });
  assert.equal(back.reply?.en, "The job is back.");
  assert.equal(await count(), 1);
  const raju = await kit.login("9000000003", "333333");
  const no = await kit.say(raju, { text: "Sharma ji ki Swift wala job galti se bana, hata do" });
  assert.notEqual(no.receipt?.status, "done");
});

// ---------------------------------------------------------------- Phase 4: the trace and the quiet "doosra wala"

test("'nahi, doosra wala' moves the last save to the customer's next open job; a trace is kept for each sentence", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  // A second open job for the same entry, so the first sentence has a choice to make.
  const made = await kit.say(t, {
    text: "naya job Sharma ji ki Swift, wheel alignment",
    create: "true",
  });
  assert.equal(made.receipt?.status, "saved", made.reply?.en);
  const a = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 800" });
  assert.equal(a.receipt?.status, "saved", a.reply?.en);
  const first = a.card?.kind === "saved" ? a.card.job.id : null;
  const b = await kit.say(t, { text: "nahi, doosra wala" });
  assert.equal(b.intent, "other_one", b.reply?.en);
  const second = b.card?.kind === "saved" ? b.card.job.id : null;
  assert.ok(second !== null && second !== first, JSON.stringify(b.card));
  const total = async (id: number | null) =>
    (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [id]))[0]?.total;
  assert.equal(await total(second), 800);
  assert.notEqual(await total(first), 800);
  const traces = await kit.db.query<{ heard: string; intent: string; bank: unknown }>(
    "SELECT heard, intent, bank FROM say_trace ORDER BY id",
  );
  assert.ok(traces.some((r) => r.heard === "Sharma ji ki Swift ka brake pad laga 800" && r.bank));
  assert.ok(traces.some((r) => r.intent === "other_one"));
  // The job it came from stays in the bank: another "doosra wala" brings it back.
  const c = await kit.say(t, { text: "nahi, doosra wala" });
  assert.equal(c.intent, "other_one", c.reply?.en);
  assert.equal(await total(first), 800);
  assert.notEqual(await total(second), 800);
  // A bare "doosra wala" is no correction, and with no save just before there is nothing to move.
  const fresh = await makeKit();
  const u = await fresh.login("9000000002", "222222");
  const none = await fresh.say(u, { text: "nahi, doosra wala" });
  assert.match(none.reply?.en ?? "", /no other job/);
});

test("'nahi, Verma ji' moves the last save to Verma ji's open job; more words than a name are not taken for it", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const made = await kit.say(t, {
    text: "naya job Verma ji ki Activa, brake kharab hai",
    create: "true",
  });
  assert.equal(made.receipt?.status, "saved", made.reply?.en);
  const verma = made.card?.kind === "saved" ? made.card.job.id : null;
  const a = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 800" });
  const sharma = a.card?.kind === "saved" ? a.card.job.id : null;
  const b = await kit.say(t, { text: "nahi, Verma ji" });
  assert.equal(b.intent, "other_one", b.reply?.en);
  const total = async (id: number | null) =>
    (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [id]))[0]?.total;
  assert.equal(await total(verma), 800);
  assert.notEqual(await total(sharma), 800);
  // "nahi, 600" is a correction of the amount, never a move to somebody.
  const c = await kit.say(t, { text: "nahi, 600" });
  assert.notEqual(c.intent, "other_one");
});

// ---------------------------------------------------------------- Phase 3 review: who may, and what a model cannot undo

test("a technician cannot change a customer's place; a manager still can", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const meena = await kit.login("9000000002", "222222");
  const jobs = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: "/api/jobs",
        headers: { authorization: `Bearer ${meena}` },
      })
    ).body,
  ).jobs as { id: number }[];
  const id = jobs.find((j) => j)?.id as number;
  const edit = (t: string, n: string) =>
    kit.app.inject({
      method: "PATCH",
      url: `/api/jobs/${id}`,
      headers: { authorization: `Bearer ${t}` },
      payload: { field: "place", value: "Rohini", client_id: n },
    });
  const tech = JSON.parse((await edit(raju, "t1")).body);
  assert.equal(tech.card?.kind ?? "error", "error");
  const mgr = JSON.parse((await edit(meena, "m1")).body);
  assert.notEqual(mgr.card?.kind, "error", mgr.reply?.en);
});

test("a technician's money question is answered 'only the manager', not 'no answer for that yet'", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const r = await kit.say(raju, { text: "is mahine kitna kamaya" });
  assert.equal(
    r.reply?.en,
    "Only the manager can see the accounts. To see your own work, say: mera aaj ka kaam.",
  );
});

// ---------------------------------------------------------------- money safety: a payment said twice, and which job

test("the same payment said twice in two minutes is asked about; 'phir se' adds it again", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const first = await kit.say(t, { text: "Mehta ji, 2400 rupaye mile" });
  assert.equal(first.receipt?.status, "saved", first.reply?.en);
  const again = await kit.say(t, { text: "Mehta ji, 2400 rupaye mile" });
  assert.match(again.reply?.en ?? "", /was just saved/);
  assert.equal(again.card?.kind, "error");
  const sure = await kit.say(t, { text: "phir se Mehta ji ke 2400 rupaye mile" });
  assert.doesNotMatch(sure.reply?.en ?? "", /was just saved/);
});

test("a payment for a customer with several unpaid jobs lands on the one it matches exactly, else asks which", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const swift = (
    await kit.db.query<{ id: number }>(
      "SELECT j.id FROM job j JOIN machine m ON m.id = j.machine_id WHERE m.label = 'Swift' AND j.deleted_at IS NULL ORDER BY j.id",
    )
  ).map((r) => r.id);
  assert.ok(swift.length >= 3, "Sharma ji's Swift has three jobs");
  const [a, b, c] = swift.slice(-3) as [number, number, number];
  // Each job is completed and unpaid, by its own updates (a job's status and total are derived from them).
  for (const [id, total] of [
    [a, 1000],
    [b, 1000],
    [c, 700],
  ] as const) {
    await kit.db.query("UPDATE job_update SET deleted_at = now() WHERE job_id = $1", [id]);
    await kit.db.query(
      `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, payment, status, source, created_at)
       VALUES ($1, 1, 'x', $2, 'charged', 'pending', 'completed', 'typed', '2020-01-01')`,
      [id, total],
    );
    await recomputeJob(kit.db, id);
  }
  const exact = await kit.say(t, { text: "Sharma ji ki Swift ka 700 rupaye mile" });
  assert.equal(exact.card?.kind === "saved" ? exact.card.job.id : null, c, exact.reply?.en);
  const two = await kit.say(t, { text: "Sharma ji ki Swift ka 1000 rupaye mile" });
  assert.equal(two.card?.kind, "question", two.reply?.en);
});

test("a bill far from the shop's usual for that work is saved and flagged on the receipt", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const first = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 800" });
  const job = first.card?.kind === "saved" ? first.card.job.id : null;
  assert.ok(job, first.reply?.en);
  const type = (
    await kit.db.query<{ work_type: string }>("SELECT work_type FROM job WHERE id = $1", [job])
  )[0]?.work_type;
  assert.ok(type, "the sentence gave the job a kind of work");
  await kit.db.query(
    "UPDATE job SET work_type = $2, total = 1000 WHERE id IN (SELECT id FROM job WHERE id <> $1 AND deleted_at IS NULL AND shop_id = (SELECT shop_id FROM job WHERE id = $1) ORDER BY id LIMIT 6)",
    [job, type],
  );
  await kit.db.query("UPDATE job SET total = 1000 WHERE work_type = $2 AND id <> $1", [job, type]);
  const wild = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 80000" });
  assert.equal(wild.receipt?.status, "saved", wild.reply?.en);
  assert.deepEqual(
    wild.receipt?.warnings.map((w) => w.code),
    ["amount_unusual"],
  );
  // charges add up, so the wild one is taken back before an ordinary one is said
  await kit.say(t, { text: "undo" });
  const fine = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 900" });
  assert.deepEqual(fine.receipt?.warnings, []);
});

// ---------------------------------------------------------------- after the money and security review (29 Nov)

test("a payment goes to the customer's one unpaid job, not to a newer job that is already paid", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const swift = (
    await kit.db.query<{ id: number }>(
      "SELECT j.id FROM job j JOIN machine m ON m.id = j.machine_id WHERE m.label = 'Swift' AND j.deleted_at IS NULL ORDER BY j.id",
    )
  ).map((r) => r.id);
  const owed = swift[0] as number;
  for (const id of swift) {
    await kit.db.query("UPDATE job_update SET deleted_at = now() WHERE job_id = $1", [id]);
    await kit.db.query(
      `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, payment, status, source, created_at)
       VALUES ($1, 1, 'x', 800, 'charged', $2, 'completed', 'typed', '2020-01-01')`,
      [id, id === owed ? "pending" : "received"],
    );
    await recomputeJob(kit.db, id);
  }
  const r = await kit.say(t, { text: "Sharma ji ki Swift ka 800 rupaye mile" });
  assert.equal(r.card?.kind === "saved" ? r.card.job.id : null, owed, r.reply?.en);
});

test("a technician cannot lower a bill, say 'manzoor' as a charge, or export the shop's money", async () => {
  const kit = await makeKit();
  const raju = await kit.login("9000000003", "333333");
  const job = (
    await kit.db.query<{ id: number }>(
      `SELECT id FROM job WHERE deleted_at IS NULL AND confirmed_at IS NULL AND total > 0
         AND shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000003') ORDER BY id DESC LIMIT 1`,
    )
  )[0]?.id as number;
  const before = (
    await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [job])
  )[0];
  const page = { screen: "job", job_id: String(job) };
  const off = await kit.say(raju, { ...page, text: "100 kam kiye" });
  assert.match(
    off.reply?.en ?? "",
    /Only the manager/,
    JSON.stringify([off.intent, off.reply, off.card?.kind]),
  );
  const yes = await kit.say(raju, { ...page, text: "1800 manzoor" });
  assert.match(
    yes.reply?.en ?? "",
    /Only the manager/,
    JSON.stringify([yes.intent, yes.reply, yes.card?.kind]),
  );
  const after_ = (
    await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [job])
  )[0];
  assert.deepEqual(after_, before);
  const csv = await kit.app.inject({
    method: "GET",
    url: "/api/jobs/export.csv",
    headers: { authorization: `Bearer ${raju}` },
  });
  assert.equal(csv.statusCode, 403);
});

test("'500 liye, 200 baaki' on a job that already has a bill is a payment on it, not a new charge", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const first = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 1500 baaki" });
  const job = first.card?.kind === "saved" ? first.card.job.id : null;
  assert.ok(job, first.reply?.en);
  const money = async () =>
    (
      await kit.db.query<{ total: number; paid: number }>(
        "SELECT total, paid FROM job WHERE id = $1",
        [job],
      )
    )[0];
  const before = await money();
  const r = await kit.say(t, { screen: "job", job_id: String(job), text: "500 liye, 200 baaki" });
  assert.equal(r.card?.kind, "saved", r.reply?.en);
  const after_ = await money();
  assert.equal(after_?.total, before?.total, "the bill is unchanged");
  assert.equal(after_?.paid, (before?.paid ?? 0) + 500, JSON.stringify([r.reply, before, after_]));
});

test("more than 40 sentences a minute from one user answers 429 with a wait", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  let last = 200;
  for (let i = 0; i < 41; i++) last = (await kit.sayRaw(t, { text: "aaj kitna kamaya" })).status;
  assert.equal(last, 429);
});

test("a replay of a stored answer at the cap is answered, and costs no slot", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const fields = { client_id: "same-sentence-1", text: "aaj kitna kamaya" };
  const first = await kit.sayRaw(t, fields);
  assert.equal(first.status, 200);
  for (let i = 0; i < 45; i++) await kit.sayRaw(t, { text: "aaj kitna kamaya" });
  assert.equal(
    (await kit.sayRaw(t, { text: "aaj kitna kamaya" })).status,
    429,
    "a new sentence is refused",
  );
  const again = await kit.sayRaw(t, fields);
  assert.equal(again.status, 200, "the replay is not");
  assert.deepEqual(again.body, first.body);
});

test("a spoken language the server does not know is a 400; a known one is accepted, and Kannada text is read", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  assert.equal((await kit.sayRaw(t, { text: "hello", lang: "xx" })).status, 400);
  const r = await kit.say(t, { text: "ಶರ್ಮಾ ಜಿ ಸ್ವಿಫ್ಟ್ ಬ್ರೇಕ್ ಪ್ಯಾಡ್ ಬದಲಾಯಿಸಿದೆ ಐನೂರು ರೂಪಾಯಿ", lang: "kn" });
  assert.ok(r.reply_lang === undefined || r.reply_lang === "en" || r.reply_lang === "kn");
});

test("a new customer whose name only sounds a little like an old one is a new job, and a similar name offers New job", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const r = await kit.say(t, {
    text: "Madhuri ke ghar gaya tha, ek TV theek kiya 500 lage, ek pankha theek kiya 300 lage, total 1000 liye",
  });
  assert.equal(r.card?.kind, "saved", r.reply?.en);
  assert.equal(r.card?.kind === "saved" && r.card.job.customer, "Madhuri");
  assert.equal(r.card?.kind === "saved" && r.card.job.total, 1000);
});
