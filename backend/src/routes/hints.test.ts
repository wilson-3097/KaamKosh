// Every sentence the app suggests, in both languages, for every role and screen, typed through the same rules-only
// path a typed sentence takes (no key, so no model). A hint must be read as meant and must not save junk or move money
// it should not.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { Brief, Hints, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const LOGIN = {
  solo: ["9000000001", "111111"],
  manager: ["9000000002", "222222"],
  technician: ["9000000003", "333333"],
} as const;
type Role = keyof typeof LOGIN;
// the reason label names the hint: the intents it may be read as, whether it creates a job, whether it moves money
const WANT: Record<string, { intents: string[]; creates?: boolean; money?: boolean }> = {
  "A whole job in one sentence": { intents: ["update_job", "new_job"], creates: true, money: true },
  "When money comes in": { intents: ["update_job"], creates: true, money: true },
  "Ask what is pending": { intents: ["ask_hisaab"] },
  "Start a job": { intents: ["new_job"], creates: true },
  "See your own work": { intents: ["ask_mine"] },
  "Your own work": { intents: ["ask_mine"] },
  "The pending list": { intents: ["ask_hisaab", "ask_count"] },
  "Hear the counts": { intents: ["ask_count"] },
  "Today's work": { intents: ["ask_count"] },
  "Hear the list": { intents: ["ask_hisaab"] },
  "Money for this job": { intents: ["update_job"], money: true },
  "Set the due day": { intents: ["schedule"] },
  "Assign it": { intents: ["schedule"] },
  "Fix the amount": { intents: ["correct"], money: true },
  // the chat screens: the answer must come with a result
  Earnings: { intents: [] },
  Pending: { intents: [] },
  "Top customer": { intents: [] },
  Count: { intents: [] },
};
const CHAT_SCREENS = ["hisaab", "ask"];
const get = async <T>(kit: Kit, token: string, url: string) =>
  (
    await kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } })
  ).json() as T;

const totals = async (kit: Kit) =>
  (
    await kit.db.query<{ n: number; total: number; paid: number }>(
      "SELECT count(*)::int AS n, coalesce(sum(total), 0)::int AS total, coalesce(sum(paid), 0)::int AS paid FROM job",
    )
  )[0] as { n: number; total: number; paid: number };

test("every hint is read as meant by the rules alone and saves no junk", async () => {
  let tried = 0;
  for (const role of Object.keys(LOGIN) as Role[]) {
    for (const screen of ["first_run", "jobs", "job", "hisaab", "ask", "brief"]) {
      const probe = await makeKit();
      const t0 = await probe.login(LOGIN[role][0], LOGIN[role][1]);
      const hints =
        screen === "brief"
          ? (await get<Brief>(probe, t0, "/api/brief")).say
          : (await get<Hints>(probe, t0, `/api/hints?screen=${screen}`)).hints;
      assert.ok(hints.length > 0, `${role}/${screen} has hints`);
      for (const hint of hints) {
        const want = WANT[hint.why.en];
        assert.ok(want, `${role}/${screen}: no expectation for "${hint.why.en}"`);
        if (role === "technician")
          assert.ok(!want.money, `${role}/${screen}: a technician is not shown "${hint.say.en}"`);
        if (role !== "manager") assert.ok(!/Raju/.test(hint.say.en), `${role}: "${hint.say.en}"`);
        for (const lang of ["hi", "en"] as const) {
          const text = hint.say[lang];
          const kit = await makeKit();
          const token = await kit.login(LOGIN[role][0], LOGIN[role][1]);
          const label = `${role}/${screen}/${lang} "${text}"`;
          tried++;
          if (CHAT_SCREENS.includes(screen)) {
            if (role === "technician") continue; // the chat is the manager's
            const res = await kit.app.inject({
              method: "POST",
              url: "/api/ask",
              headers: { authorization: `Bearer ${token}` },
              payload: { client_id: randomUUID(), text },
            });
            const body = res.json() as { reply: { en: string }; result: unknown };
            assert.ok(res.statusCode === 200 && body.result !== null, `${label}: ${body.reply.en}`);
            continue;
          }
          const jobs = (
            await get<{ jobs: { id: number; status: string }[] }>(kit, token, "/api/jobs")
          ).jobs;
          const open = (jobs.find((j) => j.status !== "completed") ?? jobs[0])?.id;
          const before = await totals(kit);
          const r = await kit.sayRaw(token, {
            text,
            screen: screen === "job" ? "job" : "jobs",
            ...(screen === "job" ? { job_id: String(open) } : {}),
          });
          const after = await totals(kit);
          const res = r.body as SayResponse;
          assert.equal(r.status, 200, label);
          assert.ok(want.intents.includes(res.intent), `${label}: read as ${res.intent}`);
          assert.notEqual(res.card?.kind, "error", `${label}: ${res.reply?.en}`);
          if (!want.money) {
            assert.equal(after.total, before.total, `${label}: moved the total`);
            assert.equal(after.paid, before.paid, `${label}: moved the paid`);
          }
          if (!want.creates) assert.equal(after.n, before.n, `${label}: created a job`);
          if (want.creates && screen === "job")
            assert.equal(after.n, before.n, `${label}: new job`);
        }
      }
    }
  }
  assert.ok(tried > 60, `only ${tried} sentences tried`);
});
