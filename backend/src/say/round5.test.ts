import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { moneyWords } from "./moneyWords.ts";

after(closeTestDb);

async function setup() {
  const kit = await makeKit({ seed: true });
  const token = await kit.login("9000000001", "111111");
  const jobs = async (name: string) =>
    kit.db.query<{ number: number; status: string; paid: number; total: number }>(
      `SELECT j.number, j.status, j.paid, j.total FROM job j JOIN customer c ON c.id = j.customer_id
        WHERE c.name ILIKE $1 AND j.deleted_at IS NULL ORDER BY j.number`,
      [`${name}%`],
    );
  return { kit, token, jobs };
}

for (const text of ["Rane ji ka kaam ho gaya", "Rane ji ka kaam ho gaya, paisa baaki hai"]) {
  test(`1: ${text} completes, due stays`, async () => {
    const { kit, token, jobs } = await setup();
    const r = await kit.say(token, { text, source: "voice", screen: "home" });
    assert.ok(r.card);
    const j = (await jobs("Rane")).at(-1);
    assert.equal(j?.status, "completed");
    assert.equal(Number(j?.paid), 2000);
    assert.equal(Number(j?.total), 7500);
  });
}

test("1: Mehta ji ka kaam ho gaya makes no received job", async () => {
  const { kit, token } = await setup();
  await kit.say(token, { text: "Mehta ji ka kaam ho gaya", source: "voice", screen: "home" });
  const owed = await kit.db.query<{ n: number }>(
    `SELECT count(*)::int n FROM job j JOIN customer c ON c.id=j.customer_id WHERE c.name ILIKE 'Mehta%' AND j.paid = j.total AND j.total > 0 AND j.deleted_at IS NULL AND j.created_at > now() - interval '1 minute'`,
  );
  assert.equal(owed[0]?.n, 0);
});

test("3: bill 8000 kar do after a payment leaves the payment alone", async () => {
  const { kit, token, jobs } = await setup();
  await kit.say(token, { text: "Rane ji ne 1500 aur de diye", source: "voice", screen: "home" });
  const p = await jobs("Rane");
  await kit.say(token, { text: "bill 8000 kar do", source: "voice", screen: "home" });
  const a = await jobs("Rane");
  assert.equal(Number(a.at(-1)?.paid), Number(p.at(-1)?.paid));
  assert.equal(Number(a.at(-1)?.total), 8000);
});

test("3: Kapoor bill then payment then bill again keeps the payment", async () => {
  const { kit, token, jobs } = await setup();
  for (const text of [
    "Kapoor ji ka fan theek kiya, 800 baaki",
    "Kapoor ji ne 300 diye",
    "Kapoor ji ka bill 900 kar do",
  ])
    await kit.say(token, { text, source: "voice", screen: "home" });
  const k = (await jobs("Kapoor")).at(-1);
  assert.equal(Number(k?.paid), 300);
  assert.equal(Number(k?.total), 900);
});

const NOS = [
  "nahi yeh galat hai",
  "nahi nahi galat hai",
  "save mat karo",
  "wrong hai cancel",
  "ek minute",
];
const YESES = ["haan ji", "sahi hai", "haan ji sahi hai", "haan save kar do"];
for (const [list, saved] of [
  [NOS, false],
  [YESES, true],
] as const)
  for (const said of list)
    test(`4: held read-back, "${said}" ${saved ? "saves" : "cancels"}`, async () => {
      const { kit, token, jobs } = await setup();
      const n = (await jobs("Zorawar")).length;
      const h = await kit.say(token, {
        text: "Zorawar ji ka fan lagaya 800",
        source: "voice",
        screen: "home",
        hold: "true",
      });
      assert.ok(h.held);
      const r = await kit.say(token, { text: said, source: "voice", screen: "home" });
      assert.equal((await jobs("Zorawar")).length, n + (saved ? 1 : 0), JSON.stringify(r.reply));
    });

for (const [text, out] of [
  ["साड़े सात सौ", "750"],
  ["साड़े तीन हजार", "3500"],
  ["saadey saat sau", "750"],
  ["saare teen hazaar", "3500"],
  ["पांच सो", "500"],
  ["पंद्रह सो", "1500"],
  ["5 so", "500"],
  ["12 so", "1200"],
  ["saare kaam", "saare kaam"],
  ["so what", "so what"],
  ["वो सो गया", "वो सो गया"],
] as const)
  test(`7/16: ${text}`, () => assert.equal(moneyWords(devaEnglish(text)), out));

test("5: a payment that names the customer moves the focus to them", async () => {
  const { kit, token, jobs } = await setup();
  for (const text of [
    "Arora ji ka fan lagaya, 1000 baaki",
    "Kapoor ji ka geyser theek kiya, 2000 baaki",
    "Arora ji ne 500 aur diye",
    "unhone 300 diye",
  ])
    await kit.say(token, { text, source: "voice", screen: "home" });
  const a = (await jobs("Arora")).at(-1);
  const k = (await jobs("Kapoor")).at(-1);
  assert.equal(Number(a?.paid), 800);
  assert.equal(Number(k?.paid), 0);
});

test("8: a vehicle model's digits are not money", async () => {
  const { kit, token } = await setup();
  const r = await kit.say(token, {
    text: "Kohli ji ki XUV 700, brake pad lagaya, 3500 ka estimate hai",
    source: "voice",
    screen: "home",
  });
  assert.match(r.reply?.en ?? "", /3,500 estimate/);
  assert.doesNotMatch(JSON.stringify(r.reply), /\b700\b/);
});
