// The first days of a month: the seed is dated November, the clock moves to 1 and 2 December (India time). The
// app must not look empty while the last 30 days hold work. demo:check runs on a fixed clock and cannot see this.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { AskResponse, Hisaab, SoloSummary, TodayStrip } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { moneyMonthFrom } from "../time.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;
const MON = [
  "",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const DEC_1 = "2026-12-01T06:30:00.000Z";
const DEC_2 = "2026-12-02T06:30:00.000Z";

async function ask(kit: Kit, token: string, text: string): Promise<AskResponse> {
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${token}` },
    payload: { client_id: randomUUID(), text },
  });
  assert.equal(res.statusCode, 200, res.body);
  return res.json() as AskResponse;
}
const get = async <T>(kit: Kit, token: string, url: string) =>
  (
    await kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } })
  ).json() as T;

for (const [day, at] of [
  ["1 Dec", DEC_1],
  ["2 Dec", DEC_2],
] as const) {
  test(`${day}: the Ask hints and plain questions answer from the last 30 days, not "no records"`, async () => {
    for (const login of [IMRAN, MEENA]) {
      const kit = await makeKit();
      const token = await kit.login(login[0], login[1]);
      kit.clock.set(at);
      for (const q of [
        "kitna kamaya",
        "how many jobs this month",
        "इस महीने कितने जॉब हुए?",
        "कितने जॉब हुए?",
        "my best customers",
        "profit this month",
        "सबसे ज़्यादा किसने दिया?",
        "इस महीने कितना कमाया?",
      ]) {
        const r = await ask(kit, token, q);
        assert.ok(r.result !== null, `${day} "${q}": ${r.reply.en}`);
      }
    }
  });

  test(`${day}: Hisaab sets the new month against all of the last, and Home's month line is not empty`, async () => {
    const kit = await makeKit();
    const token = await kit.login(...IMRAN);
    const before = await get<Hisaab>(kit, token, "/api/hisaab");
    const november = before.months.find((m) => m.month === "2026-11")?.earned as number;
    assert.ok(november > 0);
    kit.clock.set(at);
    const h = await get<Hisaab>(kit, token, "/api/hisaab");
    assert.equal(h.earned.last_month, november);
    assert.match(h.earned.last_month_line.en, /^November /);
    const today = await get<TodayStrip>(kit, token, "/api/today");
    assert.ok(today.month.jobs > 0, "the month line counts the last 30 days");
  });
}

test("Ask: whose money is pending counts a job with no name, so every screen says the same total", async () => {
  const kit = await makeKit();
  const token = await kit.login(...IMRAN);
  await kit.say(token, { text: "fan theek kiya, 500 ka bill" });
  kit.clock.advance(61_000);
  await kit.say(token, { text: "cooler ki motor badli, 800 ka bill, 300 mile" });
  const whose = await ask(kit, token, "किसका पैसा बाकी है");
  const total = await ask(kit, token, "kitna paisa baaki hai");
  assert.equal(whose.reply.en, total.reply.en);
  const h = await get<Hisaab>(kit, token, "/api/hisaab");
  assert.ok(whose.reply.en.includes(h.pending.value_label), whose.reply.en);
  const rows = whose.result?.kind === "table" ? whose.result.rows : [];
  assert.ok(rows.some((r) => r.label === "No name"));
});

test("Ask: a weekly series with no period says the last 12 weeks, not unavailable", async () => {
  const kit = await makeKit();
  const token = await kit.login(...IMRAN);
  for (const q of ["har hafte kitna kamaya", "weekly earnings"]) {
    const r = await ask(kit, token, q);
    assert.equal(r.result?.kind, "series", `${q}: ${r.reply.en}`);
    assert.ok(r.result.kind === "series" && r.result.rows.length <= 13);
  }
});

// One rule for "this month" money: days 1-7 the last 30 days, else the 1st. Home, Ask and Insights share it.
test("moneyMonthFrom: the first week reaches back 30 days, later days start on the 1st", () => {
  assert.equal(moneyMonthFrom("2026-12-01"), "2026-11-02");
  assert.equal(moneyMonthFrom("2026-12-07"), "2026-11-08");
  assert.equal(moneyMonthFrom("2026-12-08"), "2026-12-01");
  assert.equal(moneyMonthFrom("2026-11-01"), "2026-10-03");
});

for (const [day, at, from, to] of [
  ["2 Dec", DEC_2, "2026-11-03", "2026-12-02"],
  ["7 Dec", "2026-12-07T06:30:00.000Z", "2026-11-08", "2026-12-07"],
  ["8 Dec", "2026-12-08T06:30:00.000Z", "2026-12-01", "2026-12-08"],
  ["30 Nov", "2026-11-30T06:30:00.000Z", "2026-11-01", "2026-11-30"],
] as const) {
  test(`${day}: Home, Ask and Insights count the same jobs over the same days`, async () => {
    const kit = await makeKit();
    const token = await kit.login(...IMRAN);
    kit.clock.set(at);
    const home = await get<SoloSummary>(kit, token, "/api/summary");
    const h = await get<Hisaab>(kit, token, "/api/hisaab");
    const a = await ask(kit, token, "how many jobs this month");
    assert.equal(h.earned.jobs, home.jobs);
    assert.match(
      h.range.en,
      new RegExp(`^${MON[Number(from.slice(5, 7))]} ${Number(from.slice(8))} `),
    );
    if (a.result?.kind === "figures") {
      assert.equal(a.result.period.from, from);
      assert.equal(a.result.period.to, to);
      assert.equal(a.result.jobs, home.jobs);
    } else assert.equal(home.jobs, 0, a.reply.en);
  });
}
