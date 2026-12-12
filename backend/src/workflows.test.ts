// The sample lines through the real HTTP routes, in order, as a second app would send them (design 14).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SAMPLES } from "@kaamkosh/shared/samples";
import type {
  JobDetail,
  JobSummary,
  ManagerSummary,
  SayResponse,
  SoloSummary,
  Summary,
} from "@kaamkosh/shared/types";
import { stripMoney } from "./noMoney.ts";
import { shopDb } from "./shopdb.ts";
import { closeTestDb, IST_0001, IST_2359, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

// kn, bn, ta are checked in say/localise.test.ts; these tests compare the two original languages.
const hiEn = (l: { hi: string; en: string }) => ({ hi: l.hi, en: l.en });

const S = (n: number) => SAMPLES[n - 1] as (typeof SAMPLES)[number];
const IMRAN = ["9000000001", "111111"] as const;
const RAJU = ["9000000003", "333333"] as const;
const MEENA = ["9000000002", "222222"] as const;
const script = (s: (typeof SAMPLES)[number], deva: boolean) => (deva ? s.deva : s.latin);

/** `boss`: read the shop's money as its manager does; a technician is never told it. */
async function jobsOf(kit: Kit, token: string, boss = false): Promise<JobSummary[]> {
  const r = await kit.app.inject({
    method: "GET",
    url: "/api/jobs",
    headers: { authorization: `Bearer ${boss ? await kit.login(...MEENA) : token}` },
  });
  return (JSON.parse(r.body) as { jobs: JobSummary[] }).jobs;
}
async function pageOf(
  kit: Kit,
  token: string,
  number: number,
  boss = false,
): Promise<{ id: number; detail: JobDetail }> {
  // a technician's list holds only their own jobs: a job not on it is looked up on the manager's
  const own = (await jobsOf(kit, token)).find((j) => j.number === number);
  const id = (own ?? (await jobsOf(kit, token, true)).find((j) => j.number === number))
    ?.id as number;
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${boss ? await kit.login(...MEENA) : token}` },
  });
  return { id, detail: JSON.parse(r.body) as JobDetail };
}

for (const deva of [false, true]) {
  const label = deva ? "Devanagari" : "Latin";

  test(`Imran, in order, ${label}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const history = await kit.say(t, { text: script(S(1), deva) });
    assert.equal(history.reply?.en, S(1).en);
    assert.equal(history.card?.kind, "answer");

    const work = await kit.say(t, { text: script(S(2), deva) });
    assert.equal(work.reply?.en, S(2).en);
    assert.equal(work.card?.kind, "saved");
    if (work.card?.kind === "saved") {
      assert.deepEqual(
        [work.card.job.status, work.card.job.total, work.card.job.payment],
        ["completed", 450, "received"],
      );
    }
    assert.equal(
      (await kit.say(t, { text: script(S(1), deva) })).reply?.en,
      "3 earlier jobs. The last one is read out.",
    );
    assert.equal((await kit.say(t, { text: script(S(6), deva) })).reply?.en, S(6).en);
    assert.equal((await kit.say(t, { text: script(S(1), deva) })).reply?.en, S(1).en);
  });

  test(`Raju, in order, ${label}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...RAJU);
    assert.equal((await kit.say(t, { text: script(S(3), deva) })).reply?.en, S(3).en);

    const finding = await kit.say(t, { text: script(S(4), deva) });
    assert.equal(finding.reply?.en, stripMoney(S(4).en)); // a technician is told no money
    const j141 = (await jobsOf(kit, t, true)).find((j) => j.number === 141);
    assert.equal(j141?.status, "in_progress");

    const work = await kit.say(t, { text: script(S(5), deva) });
    assert.equal(work.reply?.en, stripMoney(S(5).en));
    const after = (await jobsOf(kit, t, true)).find((j) => j.number === 141);
    assert.deepEqual([after?.status, after?.total], ["completed", 1500]);

    const page = await pageOf(kit, t, 141, true);
    const pay = await kit.say(t, {
      text: deva ? "१५०० रुपये लिए" : "1500 rupaye liye",
      screen: "job",
      job_id: String(page.id),
    });
    assert.equal(pay.reply?.en, "Saved on job 141 (Sharma ji, Swift): payment note.");
    const afterPay = (await jobsOf(kit, t, true)).find((j) => j.number === 141);
    assert.deepEqual([afterPay?.total, afterPay?.payment], [1500, "received"]);

    const undone = await kit.say(t, { text: script(S(6), deva) });
    assert.equal(undone.reply?.en, "Removed the last change on Sharma ji.");
    const detail = (await pageOf(kit, t, 141, true)).detail;
    assert.equal(detail.timeline[0]?.deleted_by, "Raju");
    assert.equal(detail.job.total, 1500);
  });
}

test("Raju's lines out of order: the history leads with the author", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  await kit.say(t, { text: S(5).latin });
  const h = await kit.say(t, { text: S(3).latin });
  assert.equal(h.reply?.en, "Raju reported this. Status: completed. 2 earlier visits.");
});

test("Money: an estimate, a charge that completes, then a payment", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const id = String((await jobsOf(kit, t, true)).find((j) => j.number === 141)?.id);
  const page = { screen: "job", job_id: id };
  await kit.say(t, { text: "1500 ka kharcha hai", ...page });
  await kit.say(t, { text: "1500 rupaye, gaadi de di", ...page });
  assert.equal((await jobsOf(kit, t, true)).find((j) => j.number === 141)?.total, 1500);
  await kit.say(t, { text: "1500 rupaye liye", ...page });
  const j = (await jobsOf(kit, t, true)).find((x) => x.number === 141);
  assert.deepEqual([j?.total, j?.payment], [1500, "received"]);
});

test("W3: one update lands on the right job each way", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  // the whole shop's list is the manager's: a technician's holds only the jobs they are involved in
  const list = await jobsOf(kit, await kit.login(...MEENA));
  const id = (n: number) => list.find((j) => j.number === n)?.id as number;
  const latest = async (n: number) => (await pageOf(kit, t, n)).detail.timeline[0]?.transcript;

  await kit.say(t, { text: "chain set order kar diya", screen: "job", job_id: String(id(139)) });
  assert.equal(await latest(139), "chain set order kar diya");
  await kit.say(t, { text: "job 140, kaam chalu" });
  // a technician's page drops a clause that holds a number ("job 140"), so the words after it are what is checked
  assert.equal(await latest(140), "kaam chalu");
  await kit.say(t, { text: "4321 wali WagonR, tyre badla" });
  assert.equal(await latest(140), "tyre badla");
  await kit.say(t, { text: "Sharma ji ki Swift, battery chahiye" });
  assert.equal(await latest(141), "Sharma ji ki Swift, battery chahiye");
});

test("D1: reply 12 comes whole and in its two parts", async () => {
  const kit = await makeKit();
  const r = await kit.say(await kit.login(...RAJU), {
    text: "Sharma ji ki gaadi mein pehle kya kiya tha?",
  });
  assert.equal(r.reply?.en, "2 jobs match. Open one and say it again.");
  assert.deepEqual(
    r.reply_parts && { title: hiEn(r.reply_parts.title), line: hiEn(r.reply_parts.line) },
    {
      title: { hi: "2 जॉब मिले", en: "2 jobs match" },
      line: { hi: "जॉब खोलकर बोलिए।", en: "Open one and say it again." },
    },
  );
});

test("Cards carry what the v2 screens draw: notes, old amounts, job rows, history marks, doubt", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);

  // D1: the matching jobs, with the full job for their rows.
  const d1 = await kit.say(raju, { text: "Sharma ji ki gaadi mein pehle kya kiya tha?" });
  assert.equal(d1.card?.kind, "answer");
  if (d1.card?.kind === "answer")
    assert.deepEqual(
      d1.card.list.map((r) => [r.job_id, r.job?.id, r.job?.customer_hi]),
      d1.card.list.map((r) => [r.job_id, r.job_id, "शर्मा जी"]),
    );
  // G2: a choice that is a job carries it; "New job" (G3) carries its title in both scripts.
  const g2 = await kit.say(raju, { text: "Sharma ji ki gaadi, kaam ho gaya" });
  assert.ok(
    choicesOf(g2)
      .filter((c) => !c.create)
      .every((c) => c.job?.id === c.job_id && c.job?.vehicle_hi),
  );
  assert.ok(choicesOf(g2).at(-1)?.create, "similar jobs always come with a New job choice");
  const g3 = await kit.say(raju, { text: "Verma ji ki Activa, kaam ho gaya" });
  assert.deepEqual(
    choicesOf(g3).map((c) => [c.job, c.title_t && hiEn(c.title_t)]),
    [[undefined, { hi: "नया जॉब", en: "New job" }]],
  );
  // D2, D3: a doubt is drawn amber; E1: an error is red.
  const d3 = await kit.say(raju, { text: "Naya job, brake kharab hai" });
  assert.equal(d3.card?.kind === "error" && d3.card.doubt, true);
  const e1 = await kit.say(raju, { text: "asdf qwer" });
  assert.equal(e1.card?.kind === "error" && e1.card.doubt, false);

  // C6: history rows carry when, who, and the update's marks.
  await kit.say(raju, { text: S(4).latin });
  const c6 = await kit.say(meena, { text: S(3).latin });
  assert.equal(c6.card?.kind, "answer");
  if (c6.card?.kind === "answer") {
    assert.equal(c6.card.about?.kind, "history");
    assert.equal(c6.card.about?.total, null);
    const top = c6.card.list[0];
    assert.deepEqual(
      [top?.author, top?.author_hi, top?.amount_kind, top?.status, top?.at],
      ["Raju", "राजू", "estimate", null, kit.clock.get()],
    );
  }

  // D5: replies 3 to 5 come apart from the box as well as in the reply.
  // two sums taken with nothing to tell them apart: the work saves, no amount is kept on a guess (money guard, 8 Dec)
  const d5 = await kit.say(raju, {
    text: "Sharma ji ki Swift, brake pad badla, 500 liye, 800 liye",
  });
  assert.equal(
    d5.card?.kind === "saved" && d5.card.note?.en,
    "Amount not understood. Say it again.",
  );
  assert.equal(d5.card?.kind === "saved" && d5.card.old_amount, null);
  const plain = await kit.say(raju, { text: "Sharma ji ki Swift, kaam chalu hai" });
  assert.equal(plain.card?.kind === "saved" && plain.card.note, null);

  // G5: a corrected amount keeps the old one for the struck-through figure.
  const g5 = await kit.say(meena, { text: "Nahi, job 141 ka amount 1300 hai" });
  // (job 141's amount from before: the D5 sentence above kept no amount)
  assert.equal(g5.card?.kind === "saved" && g5.card.old_amount, 1500);

  // H2: the OK is a one-line done card with Undo; count and jobs are what got the OK.
  const h2 = await kit.say(meena, { text: S(10).latin });
  assert.equal(h2.card?.kind === "done" && h2.card.can_undo, true);
  assert.ok(h2.card?.kind === "done" && h2.card.jobs?.length === h2.card.count);
  assert.ok(h2.card?.kind === "done" && h2.card.jobs?.every((j) => j.confirmed));
});

test("W6: several fit, nothing fits, no open job, two amounts", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const before = (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n;
  // From P1 item 1 these ask, by a tap, instead of asking the speaker to say it again.
  const several = await kit.say(t, { text: "Sharma ji ki gaadi, kaam ho gaya" });
  assert.equal(several.reply?.en, "Which job?");
  assert.equal(several.card?.kind === "question" && several.card.choices.length, 3); // two jobs and New job
  assert.equal(
    (await kit.say(t, { text: "Reddy ji ki Baleno, kaam ho gaya" })).reply?.en,
    "Not found. Start a new job for Reddy ji?",
  );
  assert.equal(
    (await kit.say(t, { text: "Verma ji ki Activa, kaam ho gaya" })).reply?.en,
    "No open job for Verma ji's Activa. Start a new one?",
  );
  assert.equal(
    (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n,
    before,
  );
  const two = await kit.say(t, { text: "Sharma ji ki Swift, 500 liye, 800 liye" });
  // two sums taken with nothing to tell them apart: the work saves, no amount is guessed (money guard, 8 Dec)
  assert.equal(two.reply?.en, "Not understood. Nothing was saved.");
  const j = (await jobsOf(kit, t, true)).find((x) => x.number === 141);
  assert.equal(j?.total, 0);
});

// ---------------------------------------------------------------- W8: new job by voice (P1 item 1)

type Choices = Extract<NonNullable<SayResponse["card"]>, { kind: "question" }>["choices"];
const choicesOf = (r: SayResponse): Choices => {
  assert.equal(r.card?.kind, "question", r.reply?.en);
  return r.card?.kind === "question" ? r.card.choices : [];
};
/** A tap on a choice: the same sentence again, with its job or `create`, as a new request. */
const tap = (kit: Kit, token: string, c: Choices[number]) =>
  kit.say(token, {
    text: c.text,
    source: "choice",
    ...(c.job_id !== undefined ? { job_id: String(c.job_id) } : {}),
    ...(c.create ? { create: "true" } : {}),
  });

for (const deva of [false, true]) {
  test(`W8: Meena's new-job line makes job 144, ${deva ? "Devanagari" : "Latin"}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...MEENA);
    const r = await kit.say(t, { text: script(S(7), deva) });
    assert.equal(r.reply?.en, S(7).en);
    assert.equal(r.intent, "new_job");
    assert.equal(r.card?.kind, "saved");
    const { detail } = await pageOf(kit, t, 144);
    const j = detail.job;
    assert.deepEqual(
      [j.customer, j.vehicle, j.status, j.assignee, j.due, j.is_repeat],
      ["Verma ji", "Activa", "new", "Raju", "2026-11-29", true],
    );
    assert.equal(j.complaint, deva ? "self start नहीं हो रहा" : "self start nahi ho raha");
    assert.equal(detail.timeline.length, 0);
  });
}

test("W8: a second new job for an open vehicle asks before a duplicate; both taps work", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  await kit.say(t, { text: S(7).latin });
  const again = await kit.say(t, { text: "Naya job, Verma ji ki Activa, brake dheela hai" });
  assert.equal(again.reply?.en, "A job is already open for Verma ji's Activa. Add to it?");
  const [add, make] = choicesOf(again);
  assert.ok(add?.job_id && make?.create);
  const jobCount = (await jobsOf(kit, t)).length;

  const added = await tap(kit, t, add);
  assert.equal(added.reply?.en, "Saved on job 144 (Verma ji, Activa): finding.");
  assert.equal((await jobsOf(kit, t)).length, jobCount, "no duplicate");
  const { detail } = await pageOf(kit, t, 144);
  assert.equal(detail.timeline[0]?.diagnosis, "brake dheela hai");

  const made = await tap(kit, t, make);
  assert.equal(made.reply?.en, "New job 145 for Verma ji.");
  assert.equal((await jobsOf(kit, t)).length, jobCount + 1);
});

// C2 (28 Nov review): said on a job's page, the question's "New job" tap arrives with screen "job" and either no
// job_id (a 400) or the page's: the page's job won and the update was saved on the WRONG job. A new job is a new job.
test("W8: 'New job' tapped on a job's page makes a new job, whether or not the page's job_id comes with it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const page = (await jobsOf(kit, t)).find((x) => x.number === 141);
  assert.ok(page);
  const onPage = { screen: "job", job_id: String(page.id) };
  for (const [label, sentence, extra, expectNumber] of [
    ["no job_id", "Reddy ji ki Baleno, oil leak hai, kaam ho gaya", { screen: "job" }, 144],
    ["the page's job_id", "Kapoor ji ki Innova, clutch ghis gaya, kaam ho gaya", onPage, 145],
  ] as const) {
    const q = await kit.say(t, { text: sentence, ...onPage });
    const [make] = choicesOf(q);
    assert.ok(make?.create, label);
    const before = await pageOf(kit, t, 141);
    const made = await kit.say(t, {
      text: make.text,
      source: "choice",
      create: "true",
      ...extra,
    });
    assert.match(made.reply?.en ?? "", new RegExp(`^New job ${expectNumber}\\.`), label);
    assert.equal(made.card?.kind === "saved" && made.card.is_new, true, label);
    const after = await pageOf(kit, t, 141);
    assert.equal(
      after.detail.timeline.length,
      before.detail.timeline.length,
      `${label}: 141 untouched`,
    );
  }
});

// H4: "nahi" to a "Which job?" question closes it. It is not "undo" for the save made a few seconds before.
test("W8: 'nahi' to 'Which job?' closes the question and leaves the save before it alone", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const saved = await kit.say(t, { text: "Sharma ji ki Swift, kaam chalu" });
  assert.equal(saved.card?.kind, "saved");
  kit.clock.advance(5_000);
  const q = await kit.say(t, { text: "Sharma jee ki gaadi service kar di" });
  assert.equal(q.reply?.en, "Which job?");
  kit.clock.advance(5_000);
  const no = await kit.say(t, { text: "nahi" });
  assert.notEqual(no.intent, "undo");
  assert.match(no.reply?.en ?? "", /^Not saved/);
  const live = await kit.db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM job_update WHERE deleted_at IS NOT NULL",
  );
  assert.equal(live[0]?.n, 0, "nothing was removed");
});

test("W8: an update that fits no job asks 'Naya job banaoon?', answered by a tap", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const q = await kit.say(t, { text: "Reddy ji ki Baleno, oil leak hai, kaam ho gaya" });
  assert.equal(q.reply?.en, "Not found. Start a new job for Reddy ji?");
  const [make] = choicesOf(q);
  assert.ok(make?.create);
  const made = await tap(kit, t, make);
  assert.equal(
    made.reply?.en,
    "New job 144. Saved on job 144 (Reddy ji, Baleno): finding, completed.",
  );
  const j = (await jobsOf(kit, t)).find((x) => x.number === 144);
  assert.deepEqual(
    [j?.customer, j?.vehicle, j?.status, j?.assignee, j?.is_repeat],
    ["Reddy ji", "Baleno", "completed", "Raju", false],
  );
  // Known, no open job: the same tap makes a Repeat job for the Activa.
  const q2 = await kit.say(t, { text: "Verma ji ki Activa, kaam chalu" });
  const [make2] = choicesOf(q2);
  assert.ok(make2);
  const made2 = await tap(kit, t, make2);
  assert.match(made2.reply?.en ?? "", /^New job 145\. Saved on job 145 \(Verma ji, Activa\)/);
  assert.equal((await jobsOf(kit, t)).find((x) => x.number === 145)?.is_repeat, true);
  // Undo removes the job made with the update.
  assert.equal(
    (await kit.say(t, { text: "hata do" })).reply?.en,
    "Removed the last change on Verma ji.",
  );
  assert.equal(
    (await jobsOf(kit, t)).find((x) => x.number === 145),
    undefined,
  );
});

test("W8: several fit, a tap picks the job", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const q = await kit.say(t, { text: "Sharma ji ki gaadi, kaam chalu" });
  const pick = choicesOf(q).find((c) => c.title.startsWith("140 "));
  assert.ok(pick);
  const r = await tap(kit, t, pick);
  assert.equal(r.reply?.en, "Saved on job 140 (Sharma ji, WagonR): in progress.");
});

test("W8: the 2-minute rule sends an update that names nothing to the job just touched", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  await kit.say(t, { text: S(4).latin });
  kit.clock.advance(60_000);
  const r = await kit.say(t, { text: "1500 rupaye liye" });
  assert.equal(r.reply?.en, "Saved on job 141 (Sharma ji, Swift): payment note.");
  kit.clock.advance(121_000);
  const late = await kit.say(t, { text: "1500 rupaye liye" });
  assert.equal(late.reply?.en, "Which job?");
  assert.equal(choicesOf(late).length, 3);
});

test("W8: a new job with nothing named asks for the name; undo removes a new job", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const r = await kit.say(t, { text: "Naya job, brake kharab hai" });
  assert.equal(r.reply?.en, "Say the customer or the vehicle.");
  assert.deepEqual(r.card, { kind: "error", retry: false, doubt: true });
  await kit.say(t, { text: S(7).latin });
  assert.equal(
    (await kit.say(t, { text: "hata do" })).reply?.en,
    "Removed the last change on Verma ji.",
  );
  assert.equal(
    (await jobsOf(kit, t)).find((x) => x.number === 144),
    undefined,
  );
});

// ---------------------------------------------------------------- W9: correction (P1 item 2)

const SALIM = ["9000000004", "444444"] as const;
const patch = (kit: Kit, token: string, id: number, body: Record<string, unknown>) =>
  kit.app.inject({
    method: "PATCH",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${token}` },
    payload: body,
  });

for (const deva of [false, true]) {
  test(`W9: 'Nahi, amount barah sau hai' changes 1500 to 1200, shown with who; undo puts it back, ${deva ? "Devanagari" : "Latin"}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...RAJU);
    await kit.say(t, { text: script(S(5), deva) });
    const r = await kit.say(t, { text: script(S(8), deva) });
    assert.equal(r.reply?.en, "Job 141 (Sharma ji, Swift): amount changed.");
    assert.equal(r.intent, "correct");
    assert.equal((await pageOf(kit, t, 141, true)).detail.job.total, 1200);
    assert.deepEqual(r.card?.kind === "saved" && r.card.changes, []); // no amount for a technician
    const { detail } = await pageOf(kit, t, 141, true);
    assert.equal(detail.timeline[0]?.amount, 1200);
    assert.deepEqual(
      detail.changes.map((c) => [c.field, c.old_value, c.new_value, c.by, c.update_id]),
      [["amount", "1500", "1200", "Raju", detail.timeline[0]?.id]],
    );
    // The row the screens draw: its sentence and short line in both scripts, the amount as first said struck
    // through with who corrected it, and its kind.
    const row = detail.timeline[0];
    assert.deepEqual(
      [row?.kind, row?.old_amount, row?.changed_by, row?.changed_by_hi],
      ["update", 1500, "Raju", "राजू"],
    );
    assert.deepEqual(row?.text, row?.transcript_t);
    assert.ok(row?.text && row.work && row.work.hi !== "" && row.work.en !== "");
    const undone = await kit.say(t, { text: "hata do" });
    assert.equal(undone.reply?.en, "Removed the last change on Sharma ji.");
    const back = (await pageOf(kit, t, 141, true)).detail;
    assert.deepEqual([back.job.total, back.timeline[0]?.amount], [1500, 1500]);
    // Put back by the undo: nothing is struck through any more.
    assert.deepEqual([back.timeline[0]?.old_amount, back.timeline[0]?.changed_by], [null, null]);
  });
}

test("a cost request is kind cost_request on the job page, a plain update is not; a new job says is_new", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const need = await kit.say(raju, { text: S(4).latin }); // a need with an estimate
  assert.equal(need.card?.kind === "saved" && need.card.is_new, false);
  const asked = (await pageOf(kit, meena, 141)).detail.timeline[0];
  assert.deepEqual([asked?.kind, asked?.decision], ["cost_request", "pending"]);
  assert.ok(asked?.work?.hi && asked.work.en); // the need, in both scripts
  await kit.say(raju, { text: "Sharma ji ki Swift, kaam chalu hai" });
  const plain = (await pageOf(kit, meena, 141)).detail.timeline[0];
  assert.deepEqual([plain?.kind, plain?.decision], ["update", null]);

  const made = await kit.say(raju, {
    text: "Naya job, Verma ji ki Activa, self start nahi ho raha",
  });
  assert.equal(made.card?.kind === "saved" && made.card.is_new, true);
});

test("a manager's own need with an estimate is approved by them, so no request waits for themselves", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  await kit.say(meena, { text: S(4).latin });
  const row = (await pageOf(kit, meena, 141)).detail.timeline[0];
  assert.deepEqual(
    [row?.kind, row?.decision, row?.decided_by],
    ["cost_request", "approved", "Meena"],
  );
});

test("what the work cost and what was taken are both kept: the cost items, the bill, the profit and the payment", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Sharma ji ke ghar fan 500 ka aaya, light 300 ka aaya, TV 1200 ka aaya, labor milake 3000 liye",
  });
  assert.equal(said.card?.kind, "saved");
  const jobId = said.card?.kind === "saved" ? said.card.job.id : 0;
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${jobId}`,
    headers: { authorization: `Bearer ${t}` },
  });
  const d = r.json() as JobDetail;
  assert.deepEqual(
    [d.job.total, d.job.cost, d.job.profit, d.job.payment, d.job.paid],
    [3000, 2000, 1000, "received", 3000],
  );
  assert.deepEqual(
    d.cost_items.map((x) => [x.description, x.amount]),
    [
      ["fan", 500],
      ["light", 300],
      ["TV", 1200],
    ],
  );
  assert.deepEqual(d.items, []);
});

test("a loss said is kept as a loss: the cost is the bill plus the loss, and the profit is minus the loss", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const detail = async (r: Awaited<ReturnType<typeof kit.say>>) => {
    assert.equal(r.card?.kind, "saved", JSON.stringify(r.reply));
    const id = r.card?.kind === "saved" ? r.card.job.id : 0;
    const res = await kit.app.inject({
      method: "GET",
      url: `/api/jobs/${id}`,
      headers: { authorization: `Bearer ${t}` },
    });
    return (res.json() as JobDetail).job;
  };
  // billed 3000 and a loss of 500: the work cost 3500
  const a = await detail(
    await kit.say(t, { text: "Sharma ji ke ghar fan theek kiya, 3000 liye, 500 ka nuksan hua" }),
  );
  assert.deepEqual([a.total, a.cost, a.profit], [3000, 3500, -500]);
  // a loss and no money at all: the whole cost is the loss
  const b = await detail(
    await kit.say(t, { text: "Gupta ji ke ghar AC ka kaam kiya, loss of 800" }),
  );
  assert.deepEqual([b.total, b.cost, b.profit], [0, 800, -800]);
});

test("W9: only the speaker's own update, or a manager's; nothing to change", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const salim = await kit.login(...SALIM);
  const meena = await kit.login(...MEENA);
  assert.equal((await kit.say(raju, { text: S(8).latin })).reply?.en, "Nothing to change.");
  await kit.say(raju, { text: S(5).latin });
  const line = "Nahi, job 141 ka amount 1300 hai";
  const r = await kit.say(salim, { text: line });
  assert.equal(r.reply?.en, "Only the manager can do this.");
  assert.deepEqual(r.card, { kind: "error", retry: false, doubt: false });
  const m = await kit.say(meena, { text: line });
  assert.equal(m.reply?.en, "Job 141 (Sharma ji, Swift): amount changed from ₹1,500 to ₹1,300.");
  assert.equal((await kit.say(meena, { text: line })).reply?.en, "Nothing to change.");
});

test("W9: a solo correction changes Imran's last job; undo restores it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  await kit.say(t, { text: S(2).latin });
  const r = await kit.say(t, { text: "Nahi, amount saat sau hai" });
  assert.equal(r.reply?.en, "Job 8 (Sharma ji): amount changed from ₹450 to ₹700.");
  assert.equal(r.card?.kind === "saved" && r.card.job.total, 700);
  assert.equal(
    (await kit.say(t, { text: "hata do" })).reply?.en,
    "Removed the last change on Sharma ji.",
  );
  assert.equal((await jobsOf(kit, t))[0]?.total, 450);
});

test("W9: an update corrected by someone else can no longer be undone by its author", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  await kit.say(raju, { text: S(5).latin });
  await kit.say(meena, { text: "Nahi, job 141 ka amount 1300 hai" });
  assert.equal(
    (await kit.say(raju, { text: "hata do" })).reply?.en,
    "That job changed since. Say a new update.",
  );
});

test("W9: the undo of a correction is refused once someone else changed the job", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const salim = await kit.login(...SALIM);
  await kit.say(raju, { text: S(5).latin });
  await kit.say(raju, { text: S(8).latin });
  await kit.say(salim, { text: "Sharma ji ki Swift, 1200 rupaye liye" });
  assert.equal(
    (await kit.say(raju, { text: "hata do" })).reply?.en,
    "That job changed since. Say a new update.",
  );
});

test("W9: a misheard name is fixed by typing, logged, and undone", async () => {
  const kit = await makeKit({ seed: "all" });
  const t = await kit.login(...RAJU);
  const { id } = await pageOf(kit, t, 141);
  const body = { client_id: "e1", field: "vehicle", value: "Swift Dzire" };
  const r = await patch(kit, t, id, body);
  assert.equal(r.statusCode, 200);
  const res = JSON.parse(r.body) as SayResponse;
  assert.equal(
    res.reply?.en,
    "Job 141 (Sharma ji, Swift): vehicle changed from Swift to Swift Dzire.",
  );
  assert.equal((await patch(kit, t, id, body)).body, r.body, "once only per client_id");
  const { detail } = await pageOf(kit, t, 141);
  assert.equal(detail.job.vehicle, "Swift Dzire");
  assert.deepEqual(
    detail.changes.map((c) => [c.field, c.old_value, c.new_value, c.by]),
    [["vehicle", "Swift", "Swift Dzire", "Raju"]],
  );
  const undo = await kit.app.inject({
    method: "POST",
    url: "/api/undo",
    headers: { authorization: `Bearer ${t}` },
    payload: { client_id: "u1" },
  });
  assert.equal(
    (JSON.parse(undo.body) as SayResponse).reply?.en,
    "Removed the last change on Sharma ji.",
  );
  const after = (await pageOf(kit, t, 141)).detail;
  assert.equal(after.job.vehicle, "Swift");
  assert.deepEqual(
    after.changes.map((c) => [c.field, c.old_value, c.new_value]),
    [
      ["vehicle", "Swift Dzire", "Swift"],
      ["vehicle", "Swift", "Swift Dzire"],
    ],
  );

  for (const bad of [
    { client_id: "e2", field: "colour", value: "red" },
    { client_id: "e2", field: "vehicle", value: "  " },
    { client_id: "e2", field: "vehicle", value: 5 }, // only an amount may be a number
    { field: "vehicle", value: "x" },
  ])
    assert.equal((await patch(kit, t, id, bad)).statusCode, 400, JSON.stringify(bad));
  const judge = await kit.login("9000020001", "720001");
  assert.equal((await patch(kit, judge, id, { ...body, client_id: "e3" })).statusCode, 404);
});

test("W9: a wrong amount is fixed by typing, like 'nahi, barah sau': the same rules, the same undo", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const salim = await kit.login(...SALIM);
  const meena = await kit.login(...MEENA);
  await kit.say(raju, { text: S(5).latin });
  const id = (await pageOf(kit, raju, 141, true)).id;
  const res = async (r: Awaited<ReturnType<typeof patch>>) => JSON.parse(r.body) as SayResponse;

  // a number or digits, once only per client_id
  const first = await patch(kit, raju, id, { client_id: "a1", field: "amount", value: 1200 });
  assert.equal(first.statusCode, 200);
  const card = (await res(first)).card;
  assert.equal((await res(first)).reply?.en, "Job 141 (Sharma ji, Swift): amount changed.");
  assert.deepEqual(
    card?.kind === "saved" && [card.old_amount, card.changes, card.can_undo, card.job.total],
    [null, [], true, 0], // a technician is told no money
  );
  assert.equal(
    (await patch(kit, raju, id, { client_id: "a1", field: "amount", value: 1200 })).body,
    first.body,
  );
  const { detail } = await pageOf(kit, raju, 141, true);
  assert.deepEqual(
    detail.changes.map((c) => [c.field, c.old_value, c.new_value, c.by]),
    [["amount", "1500", "1200", "Raju"]],
  );
  const digits = await patch(kit, raju, id, { client_id: "a2", field: "amount", value: " 1300 " });
  const typed = (await res(digits)).card;
  assert.equal(typed?.kind === "saved" && typed.job.total, 0); // no money for a technician
  assert.equal((await pageOf(kit, raju, 141, true)).detail.job.total, 1300);

  // the Undo button puts the last typed amount back
  const undo = await kit.say(raju, { text: "hata do" });
  assert.equal(undo.reply?.en, "Removed the last change on Sharma ji.");
  assert.equal((await pageOf(kit, raju, 141, true)).detail.job.total, 1200);

  // nothing new, and nobody else's update unless a manager
  assert.equal(
    (await res(await patch(kit, raju, id, { client_id: "a3", field: "amount", value: "1200" })))
      .reply?.en,
    "Nothing to change.",
  );
  const other = await res(
    await patch(kit, salim, id, { client_id: "a4", field: "amount", value: 900 }),
  );
  assert.equal(other.reply?.en, "Only the manager can do this.");
  assert.deepEqual(other.card, { kind: "error", retry: false, doubt: false });
  const boss = await res(
    await patch(kit, meena, id, { client_id: "a5", field: "amount", value: 1100 }),
  );
  assert.equal(boss.reply?.en, "Job 141 (Sharma ji, Swift): amount changed from ₹1,200 to ₹1,100.");

  // not an amount: a 400, and nothing changes
  for (const bad of [
    0,
    -5,
    1.5,
    1e21,
    "0",
    "12.5",
    "1e3",
    "01200",
    "-9",
    "1,200",
    "",
    "  ",
    "₹1,200",
    1234567890,
    null,
    {},
    [1],
  ])
    assert.equal(
      (await patch(kit, raju, id, { client_id: "bad", field: "amount", value: bad })).statusCode,
      400,
      JSON.stringify(bad),
    );
  assert.equal((await pageOf(kit, raju, 141, true)).detail.job.total, 1100);
});

test("W9: an amount typed on a job nobody has priced yet, or on a confirmed job, is refused with a reply", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  // a new job: no update has an amount to correct
  await kit.say(raju, { text: "Naya job, Verma ji ki Activa, self start nahi ho raha" });
  const verma = (await jobsOf(kit, raju, true)).find(
    (j) => j.customer === "Verma ji",
  ) as JobSummary;
  const none = JSON.parse(
    (await patch(kit, raju, verma.id, { client_id: "n1", field: "amount", value: 500 })).body,
  ) as SayResponse;
  assert.equal(none.card?.kind, "error");
  // a job the manager confirmed: only the manager changes it
  await kit.say(raju, { text: S(5).latin });
  const id = (await pageOf(kit, raju, 141, true)).id;
  await kit.app.inject({
    method: "POST",
    url: `/api/jobs/${id}/confirm`,
    headers: { authorization: `Bearer ${meena}` },
    payload: { client_id: "c1" },
  });
  const locked = JSON.parse(
    (await patch(kit, raju, id, { client_id: "l1", field: "amount", value: 900 })).body,
  ) as SayResponse;
  assert.equal(locked.card?.kind, "error");
  assert.equal((await pageOf(kit, raju, 141, true)).detail.job.total, 1500);
});

test("D1: a complaint fixed by typing loses its old pair and reads as typed in both scripts", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const before = (await pageOf(kit, t, 141, true)).detail.job;
  assert.deepEqual(before.complaint_t, { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" });
  const r = await patch(kit, t, before.id, {
    client_id: "c1",
    field: "complaint",
    value: "brake dheela",
  });
  assert.equal(r.statusCode, 200);
  const { detail } = await pageOf(kit, t, 141);
  assert.deepEqual(detail.job.complaint_t, { hi: "brake dheela", en: "brake dheela" });
  assert.deepEqual(
    detail.changes.map((c) => [c.field, c.by, c.by_hi]),
    [["complaint", "Raju", "राजू"]],
  );
});

test("D1: a corrected work line loses its old pair", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const first = (await jobsOf(kit, t)).find(
    (j) => j.work?.en === "Fixed the meter board at the shop",
  ) as JobSummary;
  const { db } = kit;
  const [u] = await db.query<{ id: number }>("SELECT id FROM job_update WHERE job_id = $1", [
    first.id,
  ]);
  const shop = (
    await db.query<{ shop_id: number }>("SELECT shop_id FROM job WHERE id = $1", [first.id])
  )[0];
  const s = shopDb(db, shop?.shop_id as number, () => new Date());
  await s.setField("update", u?.id as number, "work_done", "socket aur plug badla", 1, new Date());
  const detail = (await s.getJob(first.id)) as JobDetail;
  assert.deepEqual(detail.timeline[0]?.work_done_t, {
    hi: "socket aur plug badla",
    en: "socket aur plug badla",
  });
  assert.ok(detail.timeline[0]?.transcript_t?.hi.includes("मीटर"), "the transcript keeps its pair");
});

test("W9: the undo of a typed rename is refused once someone else renamed the same customer", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const salim = await kit.login(...SALIM);
  const j141 = (await pageOf(kit, raju, 141)).id;
  const j140 = (await pageOf(kit, raju, 140)).id; // Sharma ji's WagonR: the same customer
  const r = await patch(kit, raju, j141, {
    client_id: "e1",
    field: "customer",
    value: "Sharma Uncle",
  });
  assert.equal(r.statusCode, 200);
  const s = await patch(kit, salim, j140, {
    client_id: "e2",
    field: "customer",
    value: "Sharmaji",
  });
  assert.equal(s.statusCode, 200);
  const undo = await kit.app.inject({
    method: "POST",
    url: "/api/undo",
    headers: { authorization: `Bearer ${raju}` },
    payload: { client_id: "u1" },
  });
  assert.equal(
    (JSON.parse(undo.body) as SayResponse).reply?.en,
    "That job changed since. Say a new update.",
  );
  assert.equal((await pageOf(kit, raju, 141)).detail.job.customer, "Sharmaji");
});

test("a different amount: 'saat sau' saves 700", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, { text: S(2).latin.replace("saadhe char sau", "saat sau") });
  assert.equal(r.card?.kind === "saved" && r.card.job.total, 700);
});

test("two sessions of Imran: an undo in one leaves the other's save", async () => {
  const kit = await makeKit();
  const a = await kit.login(...IMRAN);
  const b = await kit.login(...IMRAN);
  await kit.say(a, { text: S(2).latin });
  const before = (await jobsOf(kit, a)).length;
  const undoB = await kit.say(b, { text: "hata do" });
  assert.equal(undoB.reply?.en, "Nothing to remove.");
  assert.equal((await jobsOf(kit, a)).length, before);
});

test("Isolation: a save in a judge kit changes nothing elsewhere, and a team job id is a 404 there", async () => {
  const kit = await makeKit({ seed: "all" });
  const team = await kit.login(...RAJU);
  const judge = await kit.login("9000020001", "720001");
  const teamBefore = JSON.stringify(await jobsOf(kit, team));
  await kit.say(judge, { text: S(5).latin });
  assert.equal(JSON.stringify(await jobsOf(kit, team)), teamBefore);
  const teamJob = (await jobsOf(kit, team))[0]?.id;
  const r = await kit.sayRaw(judge, { text: "kaam chalu", screen: "job", job_id: String(teamJob) });
  assert.equal(r.status, 404);
  const judge2 = await kit.login("9000020002", "720002");
  assert.equal((await jobsOf(kit, judge2)).find((j) => j.number === 141)?.status, "new");
});

test("Midnight: a save at 23:59 is today's, and at 00:01 job 140 is overdue", async () => {
  const kit = await makeKit({ at: IST_2359 });
  const t = await kit.login(...RAJU);
  const r = await kit.say(t, { text: S(5).latin });
  assert.equal(r.card?.kind === "saved" && r.card.job.overdue, false);
  assert.equal((await jobsOf(kit, t, true)).find((j) => j.number === 140)?.overdue, false);
  kit.clock.set(IST_0001);
  assert.equal((await jobsOf(kit, t, true)).find((j) => j.number === 140)?.overdue, true);
});

// ---------------------------------------------------------------- W10: manager (P1 item 3)

const MANAGE = (kit: Kit, token: string, method: "GET" | "POST", url: string, payload?: object) =>
  kit.app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, payload });
const summaryOf = async (kit: Kit, token: string) =>
  JSON.parse((await MANAGE(kit, token, "GET", "/api/summary")).body) as Summary;
/** A team shop's summary, or a failed test. */
const teamSummary = async (kit: Kit, token: string): Promise<ManagerSummary> => {
  const s = await summaryOf(kit, token);
  assert.equal(s.kind, "manager");
  return s as ManagerSummary;
};
/** A solo worker's summary, or a failed test. */
const soloSummary = async (kit: Kit, token: string): Promise<SoloSummary> => {
  const s = await summaryOf(kit, token);
  assert.equal(s.kind, "solo");
  return s as SoloSummary;
};
const ids = (jobs: JobSummary[]) => jobs.map((j) => j.id).sort((a, b) => a - b);

test("W10: the four tiles match the lists behind them, and the spoken counts match the tiles", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const jobs = await jobsOf(kit, t);
  assert.equal(jobs.length, 19);
  const s = await summaryOf(kit, t);
  assert.deepEqual(ids(s.tiles.open), ids(jobs.filter((j) => j.status !== "completed")));
  assert.deepEqual(ids(s.tiles.overdue), ids(jobs.filter((j) => j.overdue)));
  assert.deepEqual(
    ids(s.tiles.waiting_parts),
    ids(jobs.filter((j) => j.status === "waiting_parts")),
  );
  assert.deepEqual(
    ids(s.tiles.awaiting_ok),
    ids(jobs.filter((j) => j.status === "completed" && !j.confirmed)),
  );
  // Design 10: on the day of the seed, 9 open, 3 waiting for parts, 2 overdue, 2 awaiting the OK.
  assert.deepEqual(
    [s.tiles.open, s.tiles.waiting_parts, s.tiles.overdue, s.tiles.awaiting_ok].map(
      (x) => x.length,
    ),
    [9, 3, 2, 2],
  );
  assert.equal(s.today.line.en, "9 open, 3 waiting for parts, 2 completed today.");

  const spoken = async (text: string) => (await kit.say(t, { text, screen: "home" })).reply?.en;
  assert.equal(await spoken(S(9).latin), S(9).en);
  assert.equal(await spoken(S(9).deva), S(9).en);
  assert.equal(await spoken("kitne job open hain?"), `${s.tiles.open.length} jobs are open.`);
  assert.equal(await spoken("kitne job late hain?"), `${s.tiles.overdue.length} jobs are overdue.`);
  assert.equal(await spoken("kitne job OK ke liye baaki hain?"), "2 jobs await the OK.");
  assert.equal(await spoken("Aaj kya hua?"), s.today.line.en);
  const r = await kit.say(t, { text: S(9).latin });
  assert.deepEqual(
    r.card?.kind === "answer" && r.card.list.map((x) => x.job_id).sort(),
    ids(s.tiles.waiting_parts),
  );
});

for (const deva of [false, true]) {
  test(`W10: 'Sab theek hai' confirms every job awaiting the OK, and only a manager may, ${deva ? "Devanagari" : "Latin"}`, async () => {
    const kit = await makeKit();
    const raju = await kit.login(...RAJU);
    const meena = await kit.login(...MEENA);
    const no = await kit.say(raju, { text: script(S(10), deva) });
    assert.equal(no.reply?.en, "Only the manager can do this.");
    assert.deepEqual(no.card, { kind: "error", retry: false, doubt: false });
    const r = await kit.say(meena, { text: script(S(10), deva) });
    assert.equal(r.reply?.en, S(10).en);
    assert.equal((await summaryOf(kit, meena)).tiles.awaiting_ok.length, 0);
    assert.equal(
      (await kit.say(meena, { text: script(S(10), deva) })).reply?.en,
      "Nothing is waiting.",
    );
  });
}

test("W10: after the OK a technician cannot change the job, except to note a payment", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  await kit.say(raju, { text: S(5).latin }); // 141 completed: now three await the OK
  assert.equal((await kit.say(meena, { text: S(10).latin })).reply?.en, "3 jobs confirmed.");
  // Raju's own last change is on a confirmed job now: refused.
  assert.equal(
    (await kit.say(raju, { text: "hata do" })).reply?.en,
    "This job is closed. Ask the manager.",
  );
  assert.equal(
    (await kit.say(raju, { text: "job 133, kaam chalu" })).reply?.en,
    "This job is closed. Ask the manager.",
  );
  assert.equal(
    (await kit.say(raju, { text: S(8).latin })).reply?.en,
    "This job is closed. Ask the manager.",
  );
  const pay = await kit.say(raju, { text: "job 133, 800 rupaye liye" });
  assert.equal(pay.card?.kind, "saved");
  const m = await kit.say(meena, { text: "job 133, kaam chalu" });
  assert.equal(m.card?.kind, "saved");
  assert.equal((await jobsOf(kit, meena)).find((j) => j.number === 133)?.confirmed, false);
});

test("W10: the manager can undo the OK; a name narrows it; a tap confirms one job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  await kit.say(meena, { text: S(10).latin });
  assert.equal((await kit.say(meena, { text: "hata do" })).reply?.en, "Withdrew the OK on 2 jobs.");
  assert.equal((await summaryOf(kit, meena)).tiles.awaiting_ok.length, 2);

  assert.equal(
    (await kit.say(meena, { text: "Dubey ji wala theek hai" })).reply?.en,
    "1 job confirmed.",
  );
  const left = (await summaryOf(kit, meena)).tiles.awaiting_ok;
  assert.deepEqual(
    left.map((j) => j.number),
    [134],
  );

  const id = left[0]?.id as number;
  const tap = async (token: string, client_id: string, job = id) =>
    JSON.parse(
      (await MANAGE(kit, token, "POST", `/api/jobs/${job}/confirm`, { client_id })).body,
    ) as SayResponse;
  assert.equal((await tap(raju, "k1")).reply?.en, "Only the manager can do this.");
  assert.equal((await tap(meena, "k1")).reply?.en, "1 job confirmed.");
  assert.equal((await tap(meena, "k2")).reply?.en, "Nothing is waiting.");
  const missing = await MANAGE(kit, meena, "POST", "/api/jobs/999999/confirm", { client_id: "k3" });
  assert.equal(missing.statusCode, 404);
  const bad = await MANAGE(kit, meena, "POST", `/api/jobs/${id}/confirm`, {});
  assert.equal(bad.statusCode, 400);
});

// ---------------------------------------------------------------- W12: money (P1 item 5), and the summary screens

const tapJob = async (kit: Kit, token: string, url: string, client_id: string) => {
  const r = await MANAGE(kit, token, "POST", url, { client_id });
  return { status: r.statusCode, body: r.body ? (JSON.parse(r.body) as SayResponse) : null };
};
const updates = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*)::integer AS n FROM job_update"))[0]?.n;

test("H1, W14: the manager's counts, the jobs to confirm, the open jobs by technician, and 'All good'", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const s = await teamSummary(kit, meena);
  assert.deepEqual(s.counts, { open: 9, overdue: 2, waiting_parts: 3, to_confirm: 2 });
  assert.deepEqual(ids(s.to_confirm), ids(s.tiles.awaiting_ok));
  assert.deepEqual(
    s.by_technician.map((t) => [t.name, t.name_hi, t.open]),
    [
      ["Raju", "राजू", 3],
      ["Deepak", "दीपक", 2],
      ["Salim", "सलीम", 1],
    ],
  );
  assert.equal("money" in s || "received" in s, false); // a team has no money part

  const no = await tapJob(kit, raju, "/api/jobs/confirm", "a1");
  assert.equal(no.body?.reply?.en, "Only the manager can do this.");
  const ok = await tapJob(kit, meena, "/api/jobs/confirm", "a1");
  assert.equal(ok.body?.reply?.en, "2 jobs confirmed.");
  assert.equal(ok.body?.card?.kind === "done" && ok.body.card.can_undo, true);
  assert.deepEqual((await tapJob(kit, meena, "/api/jobs/confirm", "a1")).body, ok.body);
  assert.equal((await summaryOf(kit, meena)).counts.to_confirm, 0);
  assert.equal((await kit.say(meena, { text: "hata do" })).reply?.en, "Withdrew the OK on 2 jobs.");
  assert.equal((await MANAGE(kit, meena, "POST", "/api/jobs/confirm", {})).statusCode, 400);
});

test("H4, W15: a solo worker's month, money pending and the last four weeks, in India time", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const s = await soloSummary(kit, imran);
  assert.equal("to_confirm" in s || "by_technician" in s || "money" in s, false); // the money sits at the top
  const { kind, tiles, today, counts, pending_jobs, ...money } = s;
  assert.equal(kind, "solo");
  assert.deepEqual([counts.open, today.open], [tiles.open.length, tiles.open.length]); // the common part is there
  // November (seeded 28 Nov): two jobs done, ₹3,250 received; pending: Mehta ji's ₹2,400 and Rane ji's ₹5,500
  // (a ₹7,500 bill with a ₹2,000 advance).
  assert.deepEqual(money, {
    month: "2026-11",
    received: 3250,
    pending: 7900,
    jobs: 2,
    // the month's profit (shared/types.ts SoloSummary.profit, added with cost items): ₹3,250 billed less the work's cost
    profit: { month: "2026-11", amount: 690 },
    weeks: [
      { from: "2026-11-02", to: "2026-11-08", earned: 0 },
      { from: "2026-11-09", to: "2026-11-15", earned: 0 },
      { from: "2026-11-16", to: "2026-11-22", earned: 1500 },
      { from: "2026-11-23", to: "2026-11-29", earned: 1750 },
    ],
  });
  assert.deepEqual(
    pending_jobs.map((j) => [j.customer, j.customer_hi, j.total]),
    [
      ["Rane ji", "राणे जी", 7500],
      ["Mehta ji", "मेहता जी", 2400],
    ],
  );
  const at = async (iso: string) => {
    kit.clock.set(iso);
    return soloSummary(kit, imran);
  };
  assert.equal((await at("2026-11-29T18:29:00.000Z")).weeks[3]?.from, "2026-11-23"); // Sunday 23:59
  const monday = await at("2026-11-29T18:31:00.000Z"); // Monday 00:01: a new week, the same month
  assert.deepEqual(monday.weeks[3], { from: "2026-11-30", to: "2026-12-06", earned: 0 });
  assert.equal(monday.month, "2026-11");
  // 1 Dec 00:01 and 2 Dec: the first 7 days show the last 30 days, as Insights and Ask answer "this month"
  const first = await at("2026-11-30T18:31:00.000Z"); // 2 Nov to 1 Dec: both of November's jobs
  assert.deepEqual(
    [first.month, first.received, first.jobs, first.pending],
    ["2026-12", 3250, 2, 7900],
  );
  const second = await at("2026-12-02T06:00:00.000Z"); // 3 Nov to 2 Dec: the same two
  assert.deepEqual(
    [second.month, second.received, second.jobs, second.pending],
    ["2026-12", 3250, 2, 7900],
  );
  const eighth = await at("2026-12-08T06:00:00.000Z"); // the 8th: back to the calendar month
  assert.deepEqual(
    [eighth.month, eighth.received, eighth.jobs, eighth.pending],
    ["2026-12", 0, 0, 7900],
  );
});

test("W12: 'paise mil gaye' with no amount settles the customer's pending job, and Undo takes it back", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const before = await jobsOf(kit, imran);
  const mehta = before.find(
    (j) => j.customer === "Mehta ji" && j.payment === "pending",
  ) as JobSummary;
  for (const text of ["Mehta ji ke paise mil gaye", "Mehta ji ne paise de diye"]) {
    const r = await kit.say(imran, { text });
    assert.equal(r.reply?.en, "Saved for Mehta ji: payment note, ₹2,400 received.", text);
    assert.equal(r.card?.kind === "saved" && r.card.job.id, mehta.id, text);
    assert.equal((await jobsOf(kit, imran)).length, before.length, `${text}: no new job`);
    assert.equal((await kit.say(imran, { text: "hata do" })).intent, "undo");
    assert.equal((await jobsOf(kit, imran)).find((j) => j.id === mehta.id)?.payment, "pending");
  }
});

test("W12, H5: 'paisa baaki' lists the jobs with payment pending and their sum", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const r = await kit.say(imran, { text: "Paisa baaki kiska hai" });
  assert.equal(r.reply?.en, "2 jobs unpaid, ₹7,900 in all.");
  assert.equal(r.card?.kind, "answer");
  if (r.card?.kind === "answer") {
    assert.deepEqual(
      [r.card.about?.kind, r.card.about?.total, r.card.about?.count],
      ["pending", 7900, 2],
    );
    const pending = (await soloSummary(kit, imran)).pending_jobs;
    assert.deepEqual(
      r.card.list.map((x) => [x.job_id, x.amount, x.payment, x.job?.customer_hi]),
      pending.map((j) => [j.id, j.total, j.payment, j.customer_hi]), // one of them part paid
    );
  }
});

test("W12, H6: one tap marks a job received, once only, and Undo takes it back", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const raju = await kit.login(...RAJU);
  const mehta = (await jobsOf(kit, imran)).find(
    (j) => j.customer === "Mehta ji" && j.payment === "pending",
  ) as JobSummary;
  const before = await updates(kit);
  const paid = await tapJob(kit, imran, `/api/jobs/${mehta.id}/payment`, "p1");
  assert.equal(paid.body?.reply?.en, "Saved for Mehta ji: payment note, ₹2,400 received.");
  assert.equal(paid.body?.card?.kind, "saved");
  if (paid.body?.card?.kind === "saved") {
    assert.deepEqual([paid.body.card.job.payment, paid.body.card.job.total], ["received", 2400]);
    assert.deepEqual(paid.body.card.line, mehta.work);
    assert.equal(paid.body.card.can_undo, true);
  }
  assert.deepEqual(
    (await tapJob(kit, imran, `/api/jobs/${mehta.id}/payment`, "p1")).body,
    paid.body,
  );
  assert.equal(await updates(kit), (before ?? 0) + 1);
  const money = await soloSummary(kit, imran);
  assert.deepEqual([money.received, money.pending], [3250, 5500]);
  const page = (await pageOf(kit, imran, mehta.number)).detail.timeline[0];
  assert.deepEqual(
    [page?.transcript, page?.transcript_t?.en, page?.amount_kind],
    ["", "₹2,400 received", "payment"],
  );

  const again = await tapJob(kit, imran, `/api/jobs/${mehta.id}/payment`, "p2");
  assert.equal(again.body?.reply?.en, "Nothing is pending on this job.");
  assert.equal(again.body?.card?.kind, "error");
  assert.equal(
    (await kit.say(imran, { text: "hata do" })).reply?.en,
    "Removed the last change on Mehta ji.",
  );
  assert.equal((await jobsOf(kit, imran)).find((j) => j.id === mehta.id)?.payment, "pending");

  // Shop-scoped, and a malformed body.
  assert.equal((await tapJob(kit, raju, `/api/jobs/${mehta.id}/payment`, "p3")).status, 404);
  assert.equal((await tapJob(kit, imran, "/api/jobs/999999/payment", "p4")).status, 404);
  assert.equal(
    (await MANAGE(kit, imran, "POST", `/api/jobs/${mehta.id}/payment`, {})).statusCode,
    400,
  );
});

test("W12: the मिले tap also clears the rest of a part-paid job", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  await kit.say(imran, { text: "Zed ji ka kaam 1000, advance 300" });
  const job = (await jobsOf(kit, imran)).find(
    (j) => j.customer === "Zed ji" && j.payment === "partial",
  ) as JobSummary;
  assert.ok(job);
  const paid = await tapJob(kit, imran, `/api/jobs/${job.id}/payment`, "pp1");
  assert.equal(paid.body?.card?.kind, "saved");
  assert.equal((await jobsOf(kit, imran)).find((j) => j.id === job.id)?.payment, "received");
});

test("W12: a payment said for an old job, or tapped on a confirmed one, lands on it", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const before = await jobsOf(kit, imran);
  const pending = before.find((j) => j.customer === "Mehta ji" && j.payment === "pending");
  assert.ok(pending, "Mehta ji has a job with a payment pending");
  const solo = await kit.say(imran, { text: "Mehta ji, 2400 rupaye mile" });
  assert.equal(solo.reply?.en, "Saved for Mehta ji: payment note, ₹2,400 received.");
  assert.equal((await jobsOf(kit, imran)).length, before.length, "no new job");
  assert.equal(solo.card?.kind === "saved" && solo.card.job.number, pending.number);

  // Verma ji's Activa has no active job: its newest completed job, with no question.
  const shop = await kit.say(raju, { text: "Verma ji ki Activa, 750 rupaye mile" });
  assert.equal(shop.reply?.en, "Saved on job 124 (Verma ji, Activa): payment note.");

  // A technician may note a payment by voice, but not mark it received by tap: that is the manager's.
  await kit.say(raju, { text: "job 133, 1500 rupaye baaki" });
  await kit.say(meena, { text: S(10).latin });
  const id = (await jobsOf(kit, raju)).find((j) => j.number === 133)?.id as number;
  const tapped = await tapJob(kit, raju, `/api/jobs/${id}/payment`, "c1");
  assert.equal(tapped.body?.card?.kind, "error");
  assert.equal(tapped.body?.reply?.en, "Only the manager can do this.");
  assert.equal((await jobsOf(kit, meena)).find((j) => j.number === 133)?.payment, "pending");
});

// ---------------------------------------------------------------- W13: cost requests (P1 item 6)

const DEEPAK = ["9000000005", "555555"] as const;

test("W13: a need with an estimate is a request; only the manager answers it, once, and work never waits", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const deepak = await kit.login(...DEEPAK);
  const imran = await kit.login(...IMRAN);
  // I1: Deepak's chain set on job 139, as seeded.
  const { id, detail } = await pageOf(kit, deepak, 139, true);
  const ask = detail.timeline[0];
  assert.deepEqual(
    [ask?.decision, ask?.needs_t?.en, ask?.amount, ask?.amount_kind],
    ["pending", "Needs a chain set", 1800, "estimate"],
  );
  const url = `/api/updates/${ask?.id}/decision`;
  const decide = async (token: string, payload: object) => {
    const r = await MANAGE(kit, token, "POST", url, payload);
    return { status: r.statusCode, body: r.body ? (JSON.parse(r.body) as SayResponse) : null };
  };

  // Roles and bodies.
  const tech = await decide(raju, { client_id: "d0", decision: "approved" });
  assert.equal(tech.body?.reply?.en, "Only the manager can do this.");
  for (const bad of [
    { client_id: "d1", decision: "sent_back" },
    { client_id: "d1", decision: "sent_back", reason: "too_dear" },
    { client_id: "d1", decision: "approved", reason: "not_needed" },
    { client_id: "d1", decision: "maybe" },
    { decision: "approved" },
  ])
    assert.equal((await decide(meena, bad)).status, 400, JSON.stringify(bad));
  // Shop-scoped: another shop's manager-less solo worker, and an id that does not exist.
  assert.equal((await decide(imran, { client_id: "d2", decision: "approved" })).status, 404);
  const missing = await MANAGE(kit, meena, "POST", "/api/updates/999999/decision", {
    client_id: "d3",
    decision: "approved",
  });
  assert.equal(missing.statusCode, 404);

  // I3: sent back with a reason, once only per client_id.
  const no = await decide(meena, {
    client_id: "d4",
    decision: "sent_back",
    reason: "wrong_amount",
  });
  assert.equal(
    no.body?.reply?.en,
    "Job 139 (Khan sahab, Splendor): estimate sent back, wrong amount.",
  );
  assert.equal(no.body?.card?.kind, "saved");
  if (no.body?.card?.kind === "saved") {
    assert.deepEqual(no.body.card.changes, [
      { field: "decision", value: "sent_back" },
      { field: "reason", value: "wrong_amount" },
    ]);
    assert.deepEqual(no.body.card.line, { hi: "चेन सेट चाहिए", en: "Needs a chain set" });
    assert.equal(no.body.card.can_undo, false);
  }
  assert.deepEqual(
    (await decide(meena, { client_id: "d4", decision: "sent_back", reason: "wrong_amount" })).body,
    no.body,
  );
  const shown = (await pageOf(kit, deepak, 139)).detail.timeline[0];
  assert.deepEqual(
    [shown?.decision, shown?.reason, shown?.decided_by, shown?.decided_by_hi, shown?.decided_at],
    ["sent_back", "wrong_amount", "Meena", "मीना", kit.clock.get()],
  );
  const again = await decide(meena, { client_id: "d5", decision: "approved" });
  assert.equal(again.body?.reply?.en, "This cost request is already answered.");
  // Not undone, and "hata do" does not reach back past it.
  assert.equal((await kit.say(meena, { text: "hata do" })).reply?.en, "Nothing to remove.");

  // Work never waits: Deepak goes on with job 139.
  const on = await kit.say(deepak, { text: "kaam chalu hai", screen: "job", job_id: String(id) });
  assert.equal(on.card?.kind, "saved");

  // A plain update is no request; Raju's finding with an estimate is one (I2), and OK approves it.
  const plain = (await pageOf(kit, meena, 140)).detail.timeline[0];
  assert.equal(plain?.decision, null);
  const notOne = await MANAGE(kit, meena, "POST", `/api/updates/${plain?.id}/decision`, {
    client_id: "d6",
    decision: "approved",
  });
  assert.equal((JSON.parse(notOne.body) as SayResponse).reply?.en, "Nothing to decide here.");
  await kit.say(raju, { text: S(4).latin });
  const finding = (await pageOf(kit, meena, 141)).detail.timeline[0];
  assert.equal(finding?.decision, "pending");
  const ok = await MANAGE(kit, meena, "POST", `/api/updates/${finding?.id}/decision`, {
    client_id: "d7",
    decision: "approved",
  });
  assert.equal(
    (JSON.parse(ok.body) as SayResponse).reply?.en,
    "Job 141 (Sharma ji, Swift): ₹1,500 estimate approved.",
  );
  assert.equal((await pageOf(kit, raju, 141)).detail.timeline[0]?.decision, "approved");
});

test("'All good' and the payment tap stay in their shop; a pending job with no amount is paid too", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...MEENA);
  const judge = await kit.login("9000030001", "730001"); // a judge kit's Meena: a shop of her own
  assert.equal(
    (await tapJob(kit, meena, "/api/jobs/confirm", "i1")).body?.reply?.en,
    "2 jobs confirmed.",
  );
  assert.equal((await summaryOf(kit, judge)).counts.to_confirm, 2);
  const theirs = (await jobsOf(kit, judge)).find((j) => j.number === 141)?.id as number;
  await kit.say(judge, { text: "job 141, paise baaki" });
  assert.equal((await tapJob(kit, meena, `/api/jobs/${theirs}/payment`, "i2")).status, 404);
  const paid = await tapJob(kit, judge, `/api/jobs/${theirs}/payment`, "i3");
  assert.equal(paid.body?.card?.kind === "saved" && paid.body.card.job.payment, "received");
  assert.equal(
    (await pageOf(kit, judge, 141)).detail.timeline[0]?.transcript_t?.en,
    "Payment received",
  );
});

// ---------------------------------------------------------------- W17: parts cost through /api/say (P1 item 10)

async function hisaabOf(kit: Kit, token: string): Promise<{ earned: number; spent: number }> {
  const r = await kit.app.inject({
    method: "GET",
    url: "/api/hisaab",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(r.statusCode, 200);
  const h = JSON.parse(r.body) as { earned: { value: number }; spent: { value: number } };
  return { earned: h.earned.value, spent: h.spent.value };
}
/** The update said in `transcript` and the cost row saved beside it (its own line, no sentence), oldest first. */
const costRows = (kit: Kit, transcript: string) =>
  kit.db.query<{ amount: number; amount_kind: string; deleted: boolean }>(
    `SELECT amount, amount_kind, deleted_at IS NOT NULL AS deleted FROM job_update
      WHERE job_id IN (SELECT job_id FROM job_update WHERE transcript = $1)
        AND (transcript = $1 OR (transcript = '' AND amount_kind = 'cost'))
      ORDER BY id`,
    [transcript],
  );

for (const deva of [false, true]) {
  test(`W17: a price and a parts cost in one sentence, saved, counted and undone together (${deva ? "Devanagari" : "Latin"})`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const before = await hisaabOf(kit, t);
    const text = deva
      ? "गुप्ता जी के यहाँ ट्यूबलाइट लगाई, ट्यूबलाइट 250 की आई, चार सौ रुपये लिए।"
      : "Gupta ji ke yahan tubelight lagayi, tubelight 250 ki aayi, chaar sau rupaye liye.";
    const r = await kit.say(t, { text });
    assert.equal(
      r.reply?.en,
      "Saved for Gupta ji: work done, ₹400 charged, received, ₹250 parts cost.",
    );
    assert.equal(
      r.reply?.hi,
      `गुप्ता जी: ${deva ? "ट्यूबलाइट लगाई" : "tubelight lagayi"}, 400 रुपये मिले, सामान 250 रुपये। सेव हो गया।`,
    );
    assert.equal(r.card?.kind, "saved");
    if (r.card?.kind === "saved") {
      assert.equal(r.card.parts_cost, 250);
      assert.deepEqual([r.card.job.total, r.card.job.payment], [400, "received"]);
      assert.ok(!r.card.changes.some((c) => c.value === 250), "the cost is never the amount");
    }
    assert.deepEqual(
      (await costRows(kit, text)).map((x) => [x.amount, x.amount_kind, x.deleted]),
      [
        [250, "cost", false],
        [400, "charged", false],
      ],
    );
    // The job page does not say the sentence twice: the cost row reads as a line of its own.
    const number = r.card?.kind === "saved" ? r.card.job.number : 0;
    const page = (await pageOf(kit, t, number)).detail.timeline;
    assert.deepEqual(
      page.map((x) => [x.amount_kind, x.transcript === text]),
      [
        ["charged", true],
        ["cost", false],
      ],
    );
    assert.equal(page[1]?.text?.en, "Parts cost 250 rupees");
    const after = await hisaabOf(kit, t);
    assert.deepEqual([after.earned - before.earned, after.spent - before.spent], [400, 250]);

    // Undo removes both rows, and Hisaab is as it was.
    assert.equal(
      (await kit.say(t, { text: "hata do" })).reply?.en,
      "Removed the last change on Gupta ji.",
    );
    assert.deepEqual(
      (await costRows(kit, text)).map((x) => x.deleted),
      [true, true],
    );
    assert.deepEqual(await hisaabOf(kit, t), before);
  });
}

test("W17: the MCB sentence adds 450 to earned and 180 to spent; a cost alone is saved; a cost stays in its shop", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const i0 = await hisaabOf(kit, imran);
  const m0 = await hisaabOf(kit, meena);
  const r = await kit.say(imran, {
    text: "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye",
  });
  assert.equal(r.reply?.en, "Saved: work done, ₹450 charged, received, ₹180 parts cost.");
  const i1 = await hisaabOf(kit, imran);
  assert.deepEqual([i1.earned - i0.earned, i1.spent - i0.spent], [450, 180]);
  assert.deepEqual(await hisaabOf(kit, meena), m0, "Imran's cost is not Meena's");

  // Raju, on a job page: a cost said alone is one cost row; the job's total does not move.
  const { id } = await pageOf(kit, raju, 141);
  const alone = await kit.say(raju, {
    text: "saamaan 300 ka laga",
    screen: "job",
    job_id: String(id),
  });
  assert.equal(alone.reply?.en, "Saved on job 141 (Sharma ji, Swift).");
  assert.doesNotMatch(alone.reply?.hi ?? "", /300/);
  assert.equal(alone.card?.kind === "saved" && alone.card.job.total, 0);
  assert.deepEqual(
    (await costRows(kit, "saamaan 300 ka laga")).map((x) => [x.amount, x.amount_kind]),
    [[300, "cost"]],
  );
  // Spent counts parts costs said this month on the shop's jobs; Imran's figure is unchanged.
  const m1 = await hisaabOf(kit, meena);
  assert.equal(m1.spent - m0.spent, 300);
  assert.deepEqual(await hisaabOf(kit, imran), i1);
  // A technician still has no Hisaab.
  const no = await kit.app.inject({
    method: "GET",
    url: "/api/hisaab",
    headers: { authorization: `Bearer ${raju}` },
  });
  assert.equal(no.statusCode, 403);
});

// ---------------------------------------------------------------- W14: hands-free (P1 item 7)

test("W14: a 'which?' question is answered by voice: a vehicle word, a position or a job number", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const sentence = "Sharma ji ki gaadi, kaam chalu";
  const q = await kit.say(t, { text: sentence });
  assert.equal(q.reply?.en, "Which job?");
  const choices = choicesOf(q);
  // the person decides whether it is one of these jobs or a new one: no timer runs out on the card
  if (q.card?.kind === "question") {
    assert.equal(q.card.expires_at, undefined);
    assert.equal(q.card.timeout_reply, undefined);
  }
  const r = await kit.say(t, { text: "WagonR wali" });
  assert.equal(r.reply?.en, "Saved on job 140 (Sharma ji, WagonR): in progress.");
  assert.equal(r.transcript, sentence, "the stored sentence runs again, as a tap would");
  assert.equal(
    (await kit.say(t, { text: "WagonR" })).reply?.en,
    "Not understood. Nothing was saved.",
  );

  const second = choices[1];
  await kit.say(t, { text: sentence });
  kit.clock.advance(59_000);
  const byPlace = await kit.say(t, { text: "doosra" });
  assert.equal(byPlace.card?.kind === "saved" && byPlace.card.job.id, second?.job_id);

  await kit.say(t, { text: sentence });
  const byNumber = await kit.say(t, { text: `job ${choices[0]?.job?.number}` });
  assert.equal(byNumber.card?.kind === "saved" && byNumber.card.job.id, choices[0]?.job_id);
});

test("W14: 'haan' makes the new job; 'nahi' closes the question with reply 30 and never undoes", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const ask = "Reddy ji ki Baleno, oil leak hai, kaam ho gaya";
  assert.equal(
    (await kit.say(t, { text: ask })).reply?.en,
    "Not found. Start a new job for Reddy ji?",
  );
  const yes = await kit.say(t, { text: "haan ji" });
  assert.equal(
    yes.reply?.en,
    "New job 144. Saved on job 144 (Reddy ji, Baleno): finding, completed.",
  );

  // a save, then a question answered no: the save stays, nothing is made
  await kit.say(t, { text: S(4).latin });
  const count = (await jobsOf(kit, t)).length;
  await kit.say(t, { text: "Kapoor ji ki Creta, AC kharab hai" });
  const no = await kit.say(t, { text: "nahi" });
  assert.deepEqual(no.reply && hiEn(no.reply), {
    hi: "सेव नहीं हुआ: Kapoor ji ki Creta, AC kharab hai",
    en: "Not saved.",
  });
  assert.equal(no.card?.kind, "error");
  assert.equal((await jobsOf(kit, t)).length, count);
  assert.equal((await pageOf(kit, t, 141)).detail.timeline[0]?.deleted_at, null, "not undone");
  // the question is closed: a second "nahi" is the usual undo of the recent save
  assert.equal(
    (await kit.say(t, { text: "nahi" })).reply?.en,
    "Removed the last change on Sharma ji.",
  );
});

test("W14: a question closes after 60 s, on any other sentence, and belongs to its session only", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const other = await kit.login(...RAJU); // a second phone of the same user
  const meena = await kit.login(...MEENA);
  const ask = "Reddy ji ki Baleno, oil leak hai";
  const not = "Not understood. Nothing was saved.";

  await kit.say(t, { text: ask });
  kit.clock.advance(60_000);
  assert.equal((await kit.say(t, { text: "haan" })).reply?.en, not, "timed out");

  await kit.say(t, { text: ask });
  await kit.say(t, { text: "job 139, chain set order kar diya" });
  assert.equal((await kit.say(t, { text: "haan" })).reply?.en, not, "closed by a new sentence");

  await kit.say(t, { text: ask });
  assert.equal((await kit.say(other, { text: "haan" })).reply?.en, not, "another session");
  assert.equal((await kit.say(meena, { text: "haan" })).reply?.en, not, "another user");
  assert.equal(
    (await jobsOf(kit, meena)).some((j) => j.customer === "Reddy ji"),
    false,
    "nothing made",
  );
  // the asking session can still answer
  assert.match((await kit.say(t, { text: "haan" })).reply?.en ?? "", /^New job 144\./);
});

test("W14: in the cancel window only an undo or a correction counts; anything else is dropped", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const w = { in_cancel_window: "true" };
  await kit.say(t, { text: S(4).latin });
  const before = (await pageOf(kit, t, 141)).detail.timeline.length;
  const on139 = (await pageOf(kit, t, 139, true)).detail.timeline.length;

  const dropped = await kit.say(t, {
    ...w,
    text: "job 139, chain set order kar diya",
    client_id: "cw1",
  });
  assert.deepEqual([dropped.reply, dropped.card, dropped.intent], [null, null, "ignored"]);
  const again = await kit.say(t, { ...w, text: "something else", client_id: "cw1" });
  assert.deepEqual(again, dropped, "a replay returns the stored response");
  assert.equal((await pageOf(kit, t, 139, true)).detail.timeline.length, on139, "nothing saved");

  const fixed = await kit.say(t, {
    ...w,
    text: "nahi, amount 1200 hai",
    job_id: String((await pageOf(kit, t, 141)).id),
    screen: "job",
  });
  assert.equal(fixed.intent, "correct");
  const undone = await kit.say(t, { ...w, text: "nahi" });
  assert.equal(undone.reply?.en, "Removed the last change on Sharma ji.");
  assert.equal((await pageOf(kit, t, 141)).detail.timeline.length, before);

  const bad = await kit.sayRaw(t, { text: "nahi", in_cancel_window: "yes" });
  assert.equal(bad.status, 400);
  // the field is only added: without it the same sentence saves as before
  assert.equal(
    (await kit.say(t, { text: "job 139, chain set order kar diya" })).reply?.en,
    "Saved on job 139 (Khan sahab, Splendor): work done, waiting for parts.",
  );
});

test("W14: Me lists hands_free", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const me = await kit.app.inject({
    method: "GET",
    url: "/api/me",
    headers: { authorization: `Bearer ${t}` },
  });
  assert.ok((JSON.parse(me.body) as { features: string[] }).features.includes("hands_free"));
});

test("W14: a spoken answer to a question asked on a job page saves where a tap would", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const page = await pageOf(kit, meena, 141);
  const onPage = { screen: "job", job_id: String(page.id) };
  const q26 = await kit.say(meena, { ...onPage, text: "Reddy ji ki Baleno, oil leak hai" });
  assert.equal(q26.reply?.en, "Not found. Start a new job for Reddy ji?");
  const made = await kit.say(meena, { ...onPage, text: "haan" });
  assert.match(made.reply?.en ?? "", /^New job 144\. Saved on job 144 \(Reddy ji, Baleno\)/);
  assert.equal((await pageOf(kit, meena, 141)).detail.timeline.length, page.detail.timeline.length);

  await kit.say(meena, { text: S(7).latin }); // Verma ji's Activa: job 145
  const q27 = await kit.say(meena, {
    ...onPage,
    text: "Naya job, Verma ji ki Activa, brake dheela hai",
  });
  assert.equal(q27.reply?.en, "A job is already open for Verma ji's Activa. Add to it?");
  const added = await kit.say(meena, { ...onPage, text: "haan" });
  assert.equal(added.reply?.en, "Saved on job 145 (Verma ji, Activa): finding.");
  assert.equal((await pageOf(kit, meena, 141)).detail.timeline.length, page.detail.timeline.length);
});
