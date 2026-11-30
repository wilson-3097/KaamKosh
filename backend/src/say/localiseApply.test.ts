// kn, bn, ta, mr, te: draft, needs native review.
// The sentences apply.ts and the assist route write in five languages: each carries kn, bn, ta, mr and te in its own script
// and the same numbers as the English line.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Line } from "@kaamkosh/shared/strings";
import type { Hints } from "@kaamkosh/shared/types";
import { type ShopDb, shopDb } from "../shopdb.ts";
import { closeTestDb, makeKit } from "../testkit.ts";
import {
  applyMine,
  applyPayment,
  applyRemove,
  applyStatus,
  applyUndo,
  applyUpdate,
} from "./apply.ts";
import { emptyUnderstood, type Found, type Req } from "./types.ts";

after(closeTestDb);

const OWN = {
  kn: /\p{Script=Kannada}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
  mr: /\p{Script=Devanagari}/u,
  te: /\p{Script=Telugu}/u,
} as const;
const OTHER_INDIC = /[\p{Script=Devanagari}]/u;
const NATIVE_DIGIT = /(?![0-9])\p{Nd}/u;
const numbers = (s: string): string[] => (s.replace(/,/g, "").match(/\d+/g) ?? []).sort();

/** All five texts, kn, bn, ta, mr and te in their own script with Latin digits, and the numbers of the English line. */
function five(line: Line | undefined | null, what: string): void {
  assert.ok(line, `${what}: no line`);
  for (const l of ["kn", "bn", "ta", "mr", "te"] as const) {
    const text: string | undefined = line[l];
    assert.ok(text && text.length > 0, `${what}: no ${l}`);
    assert.match(text, OWN[l], `${what}: ${l} not in its script`);
    if (l !== "mr") assert.doesNotMatch(text, OTHER_INDIC, `${what}: ${l} has Devanagari`);
    assert.doesNotMatch(text, NATIVE_DIGIT, `${what}: ${l} has native digits`);
    assert.deepEqual(numbers(text), numbers(line.en), `${what}: ${l} numbers differ from English`);
  }
}

async function world() {
  const kit = await makeKit();
  const shops = await kit.db.query<{ id: number; kind: string }>(
    "SELECT id, kind FROM shop ORDER BY id",
  );
  const now = () => new Date(kit.clock.get());
  const users: Record<string, number> = {};
  for (const r of await kit.db.query<{ id: number; name: string }>(`SELECT id, name FROM "user"`))
    users[r.name] = r.id;
  const team = shopDb(kit.db, shops.find((s) => s.kind === "team")?.id as number, now);
  const solo = shopDb(kit.db, shops.find((s) => s.kind === "solo")?.id as number, now);
  const at = () => new Date(kit.clock.get());
  const req = (who: string, text = "t"): Req => ({
    sessionId: "s1",
    userId: users[who] as number,
    clientId: "c",
    transcript: text,
    source: "typed",
  });
  const jobOf = async (shop: ShopDb, n: number): Promise<Found> => ({
    kind: "job",
    job_id: (await shop.jobByNumber(n)) as number,
    chosen_by: "named",
  });
  return { kit, team, solo, at, req, jobOf };
}

test("my work: the open jobs and the done count in five languages", async () => {
  const w = await world();
  const out = await applyMine(w.solo, w.req("Imran"), w.at());
  five(out.reply, "applyMine");
});

test("job removed, and its undo, in five languages", async () => {
  const w = await world();
  const found = await w.jobOf(w.team, 141);
  const out = await applyRemove(found, w.req("Meena"), w.team, w.at());
  five(out.reply, "applyRemove");
  const back = await applyUndo(out.change, w.req("Meena"), w.team, w.at());
  five(back.reply, "the job is back");
});

test("a job's status read, with and without the money, in five languages", async () => {
  const w = await world();
  const found = await w.jobOf(w.team, 141);
  const manager = await applyStatus(found, w.team, "manager");
  five(manager.reply, "applyStatus manager");
  const technician = await applyStatus(found, w.team, "technician");
  five(technician.reply, "applyStatus technician");
});

test("a payment tap and an advance write their job-page rows in five languages", async () => {
  const w = await world();
  // a finished job with a bill and nothing received: the money is pending, so the tap records it
  const found = await w.jobOf(w.team, 141);
  const job0 = found.kind === "job" ? found.job_id : 0;
  const done = emptyUnderstood("update_job");
  done.fields.work_done = "chain badli";
  done.fields.amount = 800;
  done.fields.status = "completed";
  done.fields.payment = "pending";
  await applyUpdate(done, found, w.req("Meena"), [], w.team, w.at());
  const pending = { id: job0 };
  const tap = await applyPayment(pending.id, w.req("Meena"), w.team, w.at());
  assert.equal(tap.card.kind, "saved", JSON.stringify(tap.reply));
  const detail = await w.team.getJob(pending.id);
  five(detail?.timeline.find((t) => t.text?.en.includes("received"))?.text, "the payment row");
  const u = emptyUnderstood("update_job");
  u.fields.amount = 900;
  u.paid_now = 300;
  u.fields.parts_cost = 120;
  await applyUpdate(u, found, w.req("Meena"), [], w.team, w.at());
  const job = await w.team.getJob(found.kind === "job" ? found.job_id : 0);
  five(job?.timeline.find((t) => t.text?.en === "₹300 received")?.text, "the advance row");
  five(job?.timeline.find((t) => t.text?.en.startsWith("Parts cost"))?.text, "the parts cost row");
});

test("the hints: every reason line has kn, bn, ta, mr and te; the sentence to say stays Hindi and English", async () => {
  const kit = await makeKit();
  const cases: [[string, string], string[]][] = [
    [
      ["9000000002", "2222"],
      ["first_run", "jobs", "job", "hisaab", "ask"],
    ],
    [
      ["9000000003", "3333"],
      ["first_run", "jobs", "job"],
    ],
  ];
  for (const [[mobile, otp], screens] of cases) {
    const token = await kit.login(mobile, otp);
    for (const screen of screens) {
      const res = await kit.app.inject({
        method: "GET",
        url: `/api/hints?screen=${screen}`,
        headers: { authorization: `Bearer ${token}` },
      });
      const { hints } = JSON.parse(res.body) as Hints;
      assert.ok(hints.length > 0);
      for (const hint of hints) {
        for (const l of ["kn", "bn", "ta", "mr", "te"] as const) {
          assert.match(hint.why[l] ?? "", OWN[l], `${screen}: why "${hint.why.en}" has no ${l}`);
          assert.equal(
            hint.say[l],
            undefined,
            "a sentence to say is never in kn, bn, ta, mr or te",
          );
        }
      }
    }
  }
});
