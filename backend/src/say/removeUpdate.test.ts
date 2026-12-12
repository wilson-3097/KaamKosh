// Removing an update by voice, and a cost said again for the same part: the sentences said on the phone on 30 Nov,
// through the real route. The clock moves before every sentence, because the rows of one sentence are told by the
// time they were saved at.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import type { Line } from "@kaamkosh/shared/strings";
import type { HeldResult, SayResponse } from "@kaamkosh/shared/types";
import { gen } from "../../scripts/accuracy/generate.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { fastRule } from "./fastRules.ts";
import { GOLDEN } from "./golden.ts";
import { moneyWords } from "./moneyWords.ts";
import { costAgain } from "./updateWords.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const; // solo
const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const;
const SALIM = ["9000000004", "444444"] as const;
const DEEPAK = ["9000000005", "555555"] as const;

// As the speech engine wrote them, said by Deepak on the page of Sharma ji's WagonR (job 140).
const S1 =
  "Sharma जी की WagonR अब मेरे पास है। इसके seat फट गए हैं। मुझे वो seats, seat cover change कराना होगा जिसका ₹2000 लगेगा।";
const S2 = "इसमें spark plug का भी issue है और acceleration में भी issue है जिसके और 2000 लगेंगे।";
const S3 = "नहीं, आख़िरी वाला हटा तो spark plug और acceleration सही है।";
const S4 = "seats में और ज़्यादा पैसे लगेंगे, seats के ₹5000 लगेंगे।";

type Row = {
  by: string;
  amount: number | null;
  kind: string | null;
  decision: string | null;
  gone: boolean;
  gone_by: string | null;
};
const rowsOf = (kit: Kit, jobId: number) =>
  kit.db.query<Row>(
    `SELECT w.name AS by, u.amount, u.amount_kind AS kind, u.decision, (u.deleted_at IS NOT NULL) AS gone,
            d.name AS gone_by
       FROM job_update u JOIN "user" w ON w.id = u.user_id LEFT JOIN "user" d ON d.id = u.deleted_by
      WHERE u.job_id = $1 ORDER BY u.id`,
    [jobId],
  );
const teamJob = async (kit: Kit, number: number) =>
  (
    await kit.db.query<{ id: number }>(
      `SELECT id FROM job WHERE number = $1 AND shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000002')`,
      [number],
    )
  )[0]?.id as number;
const counts = async (kit: Kit) =>
  (
    await kit.db.query(
      `SELECT (SELECT count(*) FROM job) AS jobs, (SELECT count(*) FROM job_update) AS updates,
              (SELECT count(*) FROM job_update WHERE deleted_at IS NOT NULL) AS gone`,
    )
  )[0];
const onPage = (jobId: number) => ({ screen: "job", job_id: String(jobId) });
/** One sentence, a moment after the one before. */
function say(
  kit: Kit,
  token: string,
  text: string,
  more: Record<string, string> = {},
): Promise<SayResponse> {
  kit.clock.advance(20_000);
  return kit.say(token, { text, ...more });
}
const commit = async (kit: Kit, token: string, held: SayResponse) =>
  JSON.parse(
    (
      await kit.app.inject({
        method: "POST",
        url: `/api/held/${held.held?.id}/commit`,
        headers: { authorization: `Bearer ${token}` },
      })
    ).body,
  ) as HeldResult;

test("the live sentences: 'aakhri wala hata do' removes the second request and saves nothing; the cost said again changes the first", async () => {
  const kit = await makeKit();
  const deepak = await kit.login(...DEEPAK);
  const job = await teamJob(kit, 140);
  const page = onPage(job);
  const seeded = (await rowsOf(kit, job)).length;
  const mine = async () => (await rowsOf(kit, job)).slice(seeded);
  assert.equal((await say(kit, deepak, S1, page)).card?.kind, "saved");
  assert.equal((await say(kit, deepak, S2, page)).card?.kind, "saved");
  assert.deepEqual(
    (await mine()).map((r) => [r.amount, r.kind, r.gone]),
    [
      [2000, "estimate", false],
      [2000, "estimate", false],
    ],
  );

  const removed = await say(kit, deepak, S3, page);
  assert.equal(removed.intent, "remove_update");
  assert.deepEqual(removed.card, { kind: "done", can_undo: true });
  assert.match(
    removed.reply?.en ?? "",
    /^Job 140 \(Sharma ji, WagonR\): last update \("इसमें spark plug का भी issue है.*"\) removed\. Say undo to bring it back\.$/,
  );
  assert.match(
    removed.reply?.hi ?? "",
    /^शर्मा जी, वैगन आर: आख़िरी अपडेट \("इसमें spark plug.*"\) हटा दिया। वापस लाने के लिए undo बोलिए।$/,
  );
  assert.doesNotMatch(`${removed.reply?.en} ${removed.reply?.hi}`, /2000|2,000|₹/, "no amount");
  assert.deepEqual(
    (await mine()).map((r) => [r.amount, r.gone, r.gone_by]),
    [
      [2000, false, null],
      [2000, true, "Deepak"],
    ],
    "the second request is removed and nothing new is saved",
  );

  const back = await say(kit, deepak, "undo", page);
  assert.equal(back.reply?.en, "The update is back.");
  assert.deepEqual(
    (await mine()).map((r) => r.gone),
    [false, false],
  );

  await say(kit, deepak, S3, page);
  const again = await say(kit, deepak, S4, page);
  assert.equal(again.card?.kind, "saved", again.reply?.en);
  assert.match(
    again.reply?.en ?? "",
    /^Job 140 \(Sharma ji, WagonR\): earlier cost request \("seat cover change.*"\) changed\. No new request added\.$/,
  );
  assert.match(
    again.reply?.hi ?? "",
    /^शर्मा जी, वैगन आर: पहले वाला खर्चा \("seat cover change.*"\) बदल दिया। नया खर्चा नहीं जोड़ा।$/,
  );
  assert.doesNotMatch(`${again.reply?.en} ${again.reply?.hi}`, /[25]000|[25],000|₹/, "no amount");
  assert.deepEqual(
    (await mine()).map((r) => [r.amount, r.gone]),
    [
      [5000, false],
      [2000, true],
    ],
    "the seats request is 5000 now, and there is no third row",
  );

  await say(kit, deepak, "undo", page);
  assert.deepEqual(
    (await mine()).map((r) => [r.amount, r.gone]),
    [
      [2000, false],
      [2000, true],
    ],
  );
});

test("held: the removal is read back as 'will be removed' and done on commit; the cost said again is held the same way", async () => {
  const kit = await makeKit();
  const deepak = await kit.login(...DEEPAK);
  const job = await teamJob(kit, 140);
  const page = onPage(job);
  await say(kit, deepak, S1, page);
  await say(kit, deepak, S2, page);
  const two = async () => (await rowsOf(kit, job)).slice(-2).map((r) => [r.amount, r.gone]);

  const held = await say(kit, deepak, S3, { ...page, hold: "true" });
  assert.equal(held.intent, "remove_update");
  assert.ok(held.held, "held");
  assert.match(held.reply?.en ?? "", /"\) will be removed\.$/);
  assert.match(held.reply?.hi ?? "", /"\) हटाया जाएगा।$/);
  assert.match(held.reply?.kn ?? "", / ತೆಗೆಯಲಾಗುವುದು\.$/);
  assert.match(held.reply?.bn ?? "", / সরানো হবে।$/);
  assert.match(held.reply?.ta ?? "", / நீக்கப்படும்\.$/);
  assert.doesNotMatch(held.reply?.en ?? "", /undo/);
  assert.deepEqual(
    await two(),
    [
      [2000, false],
      [2000, false],
    ],
    "nothing is removed yet",
  );
  const done = await commit(kit, deepak, held);
  assert.equal(done.status, "committed");
  assert.match(done.response?.reply?.en ?? "", /removed\. Say undo to bring it back\.$/);
  assert.deepEqual(await two(), [
    [2000, false],
    [2000, true],
  ]);

  const again = await say(kit, deepak, S4, { ...page, hold: "true" });
  assert.ok(again.held, again.reply?.en);
  assert.match(again.reply?.en ?? "", /changed\. No new request added\.$/);
  assert.deepEqual(await two(), [
    [2000, false],
    [2000, true],
  ]);
  assert.equal((await commit(kit, deepak, again)).status, "committed");
  assert.deepEqual(await two(), [
    [5000, false],
    [2000, true],
  ]);
});

test("the manager removes anyone's last update; a solo owner's only update takes its job with it, and undo brings both back", async () => {
  const kit = await makeKit();
  const [meena, deepak] = [await kit.login(...MEENA), await kit.login(...DEEPAK)];
  const job = await teamJob(kit, 140);
  await say(kit, deepak, "clutch plate badal di", onPage(job));
  const out = await say(kit, meena, "aakhri wala hata do", onPage(job));
  assert.equal(
    out.reply?.en,
    'Job 140 (Sharma ji, WagonR): last update ("clutch plate badal di") removed. Say undo to bring it back.',
  );
  const last = async () => (await rowsOf(kit, job)).at(-1);
  assert.deepEqual(
    [(await last())?.by, (await last())?.gone, (await last())?.gone_by],
    ["Deepak", true, "Meena"],
  );
  await say(kit, meena, "undo");
  assert.equal((await last())?.gone, false);

  const imran = await kit.login(...IMRAN);
  const made = await say(kit, imran, "Verma ji ka fan theek kiya, 500 liye");
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  const state = async () =>
    (
      await kit.db.query<{ gone: boolean; total: number }>(
        "SELECT (deleted_at IS NOT NULL) AS gone, total FROM job WHERE id = $1",
        [id],
      )
    )[0];
  assert.deepEqual(await state(), { gone: false, total: 500 });
  const gone = await say(kit, imran, "last update hata do", onPage(id));
  assert.equal(gone.intent, "remove_update");
  assert.equal(gone.card?.kind, "done", gone.reply?.en);
  assert.equal((await state())?.gone, true, "a job made by that one sentence goes with it");
  assert.equal((await say(kit, imran, "undo")).reply?.en, "The update is back.");
  assert.deepEqual(await state(), { gone: false, total: 500 });
});

test("a technician removes only their own: someone else's newer update is passed over, and with none of their own it is refused", async () => {
  const kit = await makeKit();
  const [raju, salim, deepak] = [
    await kit.login(...RAJU),
    await kit.login(...SALIM),
    await kit.login(...DEEPAK),
  ];
  const job = await teamJob(kit, 140); // the only update on it is Salim's
  const none = await say(kit, raju, "aakhri wala hata do", onPage(job));
  assert.equal(none.card?.kind, "error");
  assert.equal(none.reply?.en, "Only the manager can do this.");
  assert.equal((await rowsOf(kit, job)).filter((r) => r.gone).length, 0);

  await say(kit, deepak, "seat cover badla", onPage(job));
  await say(kit, salim, "brake oil badla", onPage(job));
  const out = await say(kit, deepak, "last wala hata do", onPage(job));
  assert.equal(out.card?.kind, "done", out.reply?.en);
  assert.deepEqual(
    (await rowsOf(kit, job)).slice(-2).map((r) => [r.by, r.gone]),
    [
      ["Deepak", true],
      ["Salim", false],
    ],
  );
});

test("a cost request the manager answered is settled: not removed, and a cost said again is a new request", async () => {
  const kit = await makeKit();
  const [meena, deepak] = [await kit.login(...MEENA), await kit.login(...DEEPAK)];
  const job = await teamJob(kit, 140);
  const page = onPage(job);
  await say(kit, deepak, "seat cover chahiye, 2000 ka kharcha hai", page);
  assert.equal((await say(kit, meena, "manzoor hai", page)).intent, "decide");
  const requests = async () =>
    (await rowsOf(kit, job))
      .filter((r) => r.kind === "estimate")
      .map((r) => [r.amount, r.decision, r.gone]);
  assert.deepEqual(await requests(), [[2000, "approved", false]]);

  const no = await say(kit, deepak, "aakhri wala hata do", page);
  assert.equal(no.intent, "remove_update");
  assert.equal(no.card?.kind, "error");
  assert.equal(no.reply?.en, "That job changed since. Say a new update.");
  assert.deepEqual(await requests(), [[2000, "approved", false]]);

  assert.equal((await say(kit, deepak, "seat cover ke 5000 lagenge", page)).card?.kind, "saved");
  assert.deepEqual(await requests(), [
    [2000, "approved", false],
    [5000, null, false],
  ]);
});

test("by what it says: 'seat ka update hata do' removes the seat one and not the newest; a word no update has removes nothing", async () => {
  const kit = await makeKit();
  const deepak = await kit.login(...DEEPAK);
  const job = await teamJob(kit, 140);
  const page = onPage(job);
  await say(kit, deepak, S1, page);
  await say(kit, deepak, S2, page);
  const gone = async () => (await rowsOf(kit, job)).slice(-2).map((r) => r.gone);

  const none = await say(kit, deepak, "tyre wala update hata do", page);
  assert.equal(none.intent, "remove_update");
  assert.equal(none.card?.kind, "error");
  assert.equal(none.reply?.en, 'Nothing to remove: no update about "tyre" on this job.');
  assert.deepEqual(await gone(), [false, false]);

  const out = await say(kit, deepak, "seats ka update hata do", page);
  assert.match(
    out.reply?.en ?? "",
    /^Job 140 \(Sharma ji, WagonR\): update \("अब मेरे पास है.*"\) removed\. Say undo to bring it back\.$/,
  );
  assert.deepEqual(await gone(), [true, false]);
  await say(kit, deepak, "undo", page);
  const plug = await say(kit, deepak, "spark plug wala update delete karo", page);
  assert.equal(plug.card?.kind, "done", plug.reply?.en);
  assert.deepEqual(await gone(), [false, true]);
});

test("on the Jobs list: right after a save 'aakhri wala hata do' is about that job; later only a job named is found", async () => {
  const kit = await makeKit();
  const deepak = await kit.login(...DEEPAK);
  const job = await teamJob(kit, 140);
  const last = async () => (await rowsOf(kit, job)).at(-1)?.gone;
  assert.equal(
    (await say(kit, deepak, "Sharma ji ki WagonR, clutch plate badal di")).card?.kind,
    "saved",
  );
  const out = await say(kit, deepak, "aakhri wala hata do");
  assert.equal(out.intent, "remove_update");
  assert.equal(out.card?.kind, "done", out.reply?.en);
  assert.equal(await last(), true);
  await say(kit, deepak, "undo");
  assert.equal(await last(), false);

  kit.clock.advance(5 * 60_000);
  const late = await say(kit, deepak, "aakhri wala hata do");
  assert.equal(late.card?.kind, "error", "long after the save, 'the last one' is no job");
  assert.equal(await last(), false);
  const named = await say(kit, deepak, "Sharma ji ki WagonR ka last update hata do");
  assert.equal(named.card?.kind, "done", named.reply?.en);
  assert.equal(await last(), true);
});

test("a removal with no job to find saves nothing and removes nothing", async () => {
  const kit = await makeKit();
  const deepak = await kit.login(...DEEPAK);
  const before = await counts(kit);
  for (const text of [
    "aakhri wala hata do",
    "नहीं, आख़िरी वाला हटा तो spark plug और acceleration सही है।",
    "Sharma ji ka last update hata do", // his Swift or his WagonR: not known
    "job 999 ka last update hata do",
  ]) {
    const out = await say(kit, deepak, text);
    assert.equal(out.intent, "remove_update", text);
    assert.equal(out.card?.kind, "error", text);
    assert.equal(out.reply?.en, "Which job? Open one, or say the customer's name.", text);
  }
  assert.deepEqual(await counts(kit), before);
});

test("with a model switched on, a removal is never sent to it", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const deepak = await kit.login(...DEEPAK);
  const job = await teamJob(kit, 140);
  await say(kit, deepak, "clutch plate badal di", onPage(job));
  assert.ok(kit.calls.length > 0, "a work sentence is sent to the model");
  kit.calls.length = 0;
  const out = await say(kit, deepak, S3, onPage(job));
  assert.equal(out.intent, "remove_update");
  assert.equal(out.card?.kind, "done", out.reply?.en);
  assert.equal(kit.calls.length, 0);
});

test("a cost said again: 'aur 1000' adds to the request, a new part or 'bhi' is a new one, and nobody changes another's", async () => {
  const kit = await makeKit();
  const [raju, deepak] = [await kit.login(...RAJU), await kit.login(...DEEPAK)];
  const job = await teamJob(kit, 140);
  const page = onPage(job);
  const requests = async () =>
    (await rowsOf(kit, job))
      .filter((r) => r.kind === "estimate" && !r.gone)
      .map((r) => [r.by, r.amount]);
  await say(kit, deepak, "seat cover chahiye, 2000 ka kharcha hai", page);
  await say(kit, deepak, "seat cover ke aur 1000 lagenge", page);
  assert.deepEqual(await requests(), [["Deepak", 3000]]);
  await say(kit, deepak, "seat cover ke 500 aur lagenge", page);
  assert.deepEqual(await requests(), [["Deepak", 3500]]);
  await say(kit, deepak, "seat cover ke 5000 lagenge", page);
  assert.deepEqual(await requests(), [["Deepak", 5000]]);
  const same = await say(kit, deepak, "seat cover ke 5000 lagenge", page);
  assert.equal(same.reply?.en, "Nothing to change.");
  assert.deepEqual(await requests(), [["Deepak", 5000]]);

  await say(kit, deepak, "seat belt bhi chahiye, 800 lagenge", page);
  await say(kit, raju, "seat cover ke 6000 lagenge", page);
  // two of Deepak's requests say "seat" now: which one is meant is not known, so this is a new request, as before
  await say(kit, deepak, "seat ke 900 lagenge", page);
  assert.deepEqual(await requests(), [
    ["Deepak", 5000],
    ["Deepak", 800],
    ["Raju", 6000],
    ["Deepak", 900],
  ]);
});

test("costAgain: every word of the sentence is in one waiting request, and only in one", () => {
  const pending = [
    { id: 1, text: "इसके seat फट गए हैं। seat cover change कराना होगा जिसका ₹2000 लगेगा।" },
    { id: 2, text: "इसमें spark plug का भी issue है जिसके और 2000 लगेंगे।" },
  ];
  assert.deepEqual(costAgain(S4, 5000, pending), { id: 1, adds: false });
  assert.deepEqual(costAgain("seat ke aur 1000 lagenge", 1000, pending), { id: 1, adds: true });
  assert.deepEqual(costAgain("seat के 1000 और लगेंगे", 1000, pending), { id: 1, adds: true });
  assert.deepEqual(costAgain("seat cover ka kharcha 2500 hoga", 2500, pending), {
    id: 1,
    adds: false,
  });
  assert.deepEqual(costAgain("spark plug ke 2500 lagenge", 2500, pending), { id: 2, adds: false });
  assert.equal(costAgain("seat belt ke 800 lagenge", 800, pending), null, "a word it has not");
  assert.equal(costAgain("seat ka bhi 800 lagega", 800, pending), null, "'bhi': one more thing");
  assert.equal(costAgain("ek aur seat ke 800 lagenge", 800, pending), null, "'ek aur'");
  assert.equal(costAgain("2000 lagenge", 2000, pending), null, "no word says which");
  assert.equal(
    costAgain("seat ke 900 lagenge", 900, [...pending, { id: 3, text: "seat belt chahiye" }]),
    null,
    "two requests fit",
  );
  assert.equal(costAgain("seat ke 900 lagenge", 900, []), null);
});

test("no sentence of the golden set, the corpus or the generated sample is taken for a removal but the ones that ask for one", () => {
  const dir = new URL("./corpus", import.meta.url).pathname;
  const corpus = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .flatMap(
      (f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as { id: string; text: string }[],
    );
  const all: [string, string][] = [
    ...GOLDEN.map((g): [string, string] => [g.id, g.text]),
    ...corpus.map((r): [string, string] => [r.id, r.text]),
    ...Array.from({ length: 2000 }, (_, i): [string, string] => [`gen ${i}`, gen(2026, i).text]),
  ];
  assert.ok(all.length > 3000, `only ${all.length} sentences`);
  const hits: string[] = [];
  for (const [id, text] of all) {
    const raw = fastRule(text)?.kind === "remove_update";
    const read = fastRule(moneyWords(devaEnglish(text)))?.kind === "remove_update";
    // the route asks no model when the raw words are a removal, and the pipeline reads the normalised ones
    assert.equal(raw, read, `${id}: read two ways: ${text}`);
    if (raw) hits.push(id);
  }
  // "remove the last one", "pichli entry hata do": the corpus means the undo of a save, and this is that update
  assert.deepEqual(hits.sort(), ["cu-ta-41", "cu_en_07", "cu_hi_08", "cu_hinglish_08"]);
});

test("the new replies are in five languages, kn, bn and ta in their own script with the numbers of the English line", async () => {
  const own = { kn: /\p{Script=Kannada}/u, bn: /\p{Script=Bengali}/u, ta: /\p{Script=Tamil}/u };
  const numbers = (s: string) => (s.replace(/,/g, "").match(/\d+/g) ?? []).sort();
  const five = (line: Line | null | undefined, what: string) => {
    assert.ok(line, `${what}: no line`);
    for (const l of ["kn", "bn", "ta"] as const) {
      const text: string = line[l] ?? "";
      assert.match(text, own[l], `${what}: ${l} is not in its script: ${text}`);
      assert.doesNotMatch(text, /\p{Script=Devanagari}/u, `${what}: ${l} has Devanagari`);
      assert.deepEqual(numbers(text), numbers(line.en), `${what}: ${l} numbers differ`);
    }
  };
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const deepak = await kit.login(...DEEPAK);
  const page = onPage(await teamJob(kit, 140));
  await say(kit, deepak, "4 tyre badle, seat cover chahiye, 2000 ka kharcha hai", page);
  five((await say(kit, deepak, "seat cover ke 2500 lagenge", page)).reply, "the request changed");
  five((await say(kit, meena, "tyre wala update hata do", page)).reply, "the update removed");
  five((await say(kit, meena, "undo")).reply, "the update is back");
  five((await say(kit, meena, "last update hata do", page)).reply, "the last update removed");
  five((await say(kit, meena, "gearbox wala update hata do", page)).reply, "no such update");
});

test("with a model switched on, the cost said again still changes the first request, however the model read it", async () => {
  const reads = (fields: Record<string, unknown>) =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                intent: "update_job",
                target: {
                  named: false,
                  job_number: null,
                  ref: null,
                  alternatives: [],
                  customer_said: null,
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
                  amount: 5000,
                  amount_kind: "estimate",
                  payment: null,
                  status: null,
                  due: null,
                  assignee_said: null,
                  ...fields,
                },
                correct: null,
                count_type: null,
              }),
            },
          },
        ],
      }),
    );
  for (const fields of [
    { needs: "seats के और पैसे" },
    { work_done: "seats में ज़्यादा पैसे लगेंगे", amount_kind: "charged" },
  ]) {
    const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
    const deepak = await kit.login(...DEEPAK);
    const job = await teamJob(kit, 140);
    const seeded = (await rowsOf(kit, job)).length;
    await say(kit, deepak, S1, onPage(job)); // the model does not answer: the rules read it
    kit.respond(() => reads(fields));
    kit.calls.length = 0;
    const out = await say(kit, deepak, S4, onPage(job));
    assert.equal(kit.calls.length, 1, "the model was asked");
    assert.match(out.reply?.en ?? "", /changed\. No new request added\.$/, JSON.stringify(fields));
    assert.deepEqual(
      (await rowsOf(kit, job)).slice(seeded).map((r) => [r.amount, r.gone]),
      [[5000, false]],
    );
  }
});

test("removing a charged update takes its amount off the job's total, and undo puts it back", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const job = await teamJob(kit, 140);
  const total = async () =>
    (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [job]))[0]?.total;
  const before = await total();
  await say(kit, meena, "clutch plate badli, 1500 liye", onPage(job));
  assert.equal(await total(), (before ?? 0) + 1500);
  await say(kit, meena, "last update hata do", onPage(job));
  assert.equal(await total(), before);
  await say(kit, meena, "undo", onPage(job));
  assert.equal(await total(), (before ?? 0) + 1500);
});
