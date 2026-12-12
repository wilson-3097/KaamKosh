// Default paid (12 Dec 2026): any income amount said for a job is billed AND received, unless a pending cue (pending,
// baaki, udhaar, abhi nahi mila, later, baad mein) is said. Costs (parts, saman, cost, material) go to cost; labour is a
// cost beside a separate bill and income when it is the only money. Each sentence is read back (hold) in a fresh shop.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

async function world() {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const preview = (text: string): Promise<SayResponse> =>
    kit.say(token, { text, source: "voice", hold: "true" });
  return { kit, token, preview };
}

// [bill, paid, due, cost]; each example in English, Hinglish, Hindi (Latin) and Devanagari
type Want = [number, number, number, number];
const ROWS: [string, Want, string[]][] = [
  [
    "a: parts cost, my labour charge",
    [800, 800, 0, 300],
    [
      "Mehta ji, fixed the fan, parts cost 300, my labour charge 800",
      "Mehta ji ke yahan fan lagaya, parts cost 300, my labour charge 800",
      "Mehta ji ka pankha theek kiya, saman 300, meri mazdoori 800",
      "मेहता जी का पंखा ठीक किया, सामान 300, मेरी मज़दूरी 800",
    ],
  ],
  [
    "b: labour and parts are costs beside the money received",
    [1000, 1000, 0, 800],
    [
      "Mehta ji, fixed the fan, labour 500, parts 300, received 1000",
      "Mehta ji ke yahan fan lagaya, labour 500, parts 300, 1000 mile",
      "Mehta ji ka pankha lagaya, majdoori 500, saman 300, 1000 liye",
      "मेहता जी का पंखा लगाया, मज़दूरी 500, सामान 300, 1000 मिले",
    ],
  ],
  [
    "c: a bill with a part pending",
    [2000, 1500, 500, 800],
    [
      "Mehta ji, fixed the fan, labour 500, parts 300, billed 2000, 500 pending",
      "Mehta ji ke yahan fan lagaya, labour 500, parts 300, bill 2000, 500 pending",
      "Mehta ji ka pankha lagaya, majdoori 500, saman 300, bill 2000, 500 baaki",
      "मेहता जी का पंखा लगाया, मज़दूरी 500, सामान 300, बिल 2000, 500 बाकी",
    ],
  ],
  [
    "d: said as taken",
    [200, 200, 0, 0],
    [
      "Mehta ji fixed the motor, took 200 rupees",
      "Mehta ji ke yahan motor theek kiya 200 rupaye liye",
      "Mehta ji ka motor theek kiya, 200 rupaye liye",
      "मेहता जी के यहाँ मोटर ठीक किया 200 रुपये लिए",
    ],
  ],
  [
    "e: a bare price is paid",
    [800, 800, 0, 0],
    [
      "Mehta ji installed a fan 800",
      "Mehta ji ke yahan fan lagaya 800",
      "Mehta ji ka pankha lagaya 800 rupaye",
      "मेहता जी का पंखा लगाया 800",
    ],
  ],
  [
    "f: pending cues leave it due",
    [800, 0, 800, 0],
    [
      "Mehta ji installed a fan 800 pending",
      "Mehta ji installed a fan 800, will pay later",
      "Mehta ji ke yahan fan lagaya 800 baaki",
      "Mehta ji ka pankha lagaya 800 udhaar",
      "Mehta ji ka pankha lagaya 800 abhi nahi mila",
      "Mehta ji ka pankha lagaya 800, baad mein denge",
      "Mehta ji installed a fan, 800, pending",
      "Mehta ji ka pankha lagaya, 800 rupaye, baaki",
      "मेहता जी का पंखा लगाया, 800, बाकी",
      "मेहता जी का पंखा लगाया 800 बाकी",
      "मेहता जी का पंखा लगाया 800 उधार",
      "मेहता जी का पंखा लगाया 800 अभी नहीं मिले",
      "मेहता जी का पंखा लगाया 800 बाद में",
    ],
  ],
  [
    "g: part payment of a bill",
    [3000, 1500, 1500, 0],
    [
      "Mehta ji fixed the fan, bill 3000, received 1500",
      "Mehta ji ka pankha lagaya, bill 3000, 1500 mile",
      "Mehta ji ka pankha theek kiya, bill 3000, 1500 mile",
      "मेहता जी का पंखा लगाया, बिल 3000, 1500 मिले",
    ],
  ],
  [
    "h: bill, parts, pending",
    [3000, 1000, 2000, 1000],
    [
      "Iqbal ji's bill 3000, parts 1000, 2000 pending",
      "Iqbal ji ka bill 3000, parts 1000, 2000 pending",
      "Iqbal ji ka bill 3000, parts 1000, 2000 baaki",
      "इकबाल जी का बिल 3000, पार्ट्स 1000, 2000 बाकी",
    ],
  ],
  [
    "labour alone is the income",
    [500, 500, 0, 0],
    [
      "Mehta ji fixed the fan, labour 500",
      "Mehta ji ka pankha lagaya, mazdoori 500",
      "मेहता जी का पंखा लगाया, मज़दूरी 500",
    ],
  ],
  [
    "labour in number words is a cost beside the money received",
    [1000, 1000, 0, 500],
    [
      "Mehta ji fixed the fan, labour two hundred, parts three hundred, received one thousand",
      "Mehta ji ka pankha lagaya, labour do sau, parts teen sau, ek hazaar liye",
      "Mehta ji ka pankha lagaya, mazdoori do sau, saman teen sau, hazaar liye",
      "मेहता जी का पंखा लगाया, मज़दूरी दो सौ, सामान तीन सौ, हज़ार लिए",
    ],
  ],
  [
    "a future amount (lunga, lagenge, dena hai) is paid unless pending is said",
    [800, 800, 0, 0],
    [
      "Mehta ji ke yahan fan lagaya, 800 lunga",
      "Mehta ji ka pankha lagaya, 800 dena hai",
      "मेहता जी का पंखा लगाया, 800 लूंगा",
    ],
  ],
  [
    "a future amount with a pending cue stays due",
    [800, 0, 800, 0],
    [
      "Mehta ji ke yahan fan lagaya, 800 lunga, baaki",
      "Mehta ji ka pankha lagaya, 800 dena hai, abhi nahi mila",
      "मेहता जी का पंखा लगाया, 800 लूंगा, बाकी",
    ],
  ],
  [
    "cost words go to cost",
    [800, 800, 0, 300],
    [
      "Mehta ji installed a fan 800, cost 300",
      "Mehta ji ka pankha lagaya 800, material 300",
      "Mehta ji ka pankha lagaya 800, saman 300",
    ],
  ],
];

test("default paid: examples (a) to (h), in four languages, with pending variants", async () => {
  const failed: string[] = [];
  for (const [name, want, texts] of ROWS)
    for (const text of texts) {
      // a read-back is saved held, so each sentence gets a shop of its own
      const r = await (await world()).preview(text);
      const j = r.card?.kind === "saved" ? r.card.job : null;
      const got = [j?.total, j?.paid, j?.due_amount, j?.cost];
      if (JSON.stringify(got) !== JSON.stringify(want))
        failed.push(`${name} | ${text} | got ${got} want ${want} | ${r.reply?.en}`);
    }
  assert.deepEqual(failed, []);
});

test("default paid: the read-back says received, and due only when pending", async () => {
  const w = await world();
  const paid = await w.preview("Mehta ji ke yahan fan lagaya 800");
  assert.match(paid.reply?.en ?? "", /received/);
  assert.doesNotMatch(paid.reply?.en ?? "", /due|pending/);
  assert.match(paid.reply?.hi ?? "", /मिले|मिला|मिल/);
  const due = await w.preview("Mehta ji ke yahan fan lagaya 800 baaki");
  assert.match(due.reply?.en ?? "", /pending/);
  assert.doesNotMatch(due.reply?.en ?? "", /received/);
});

test("default paid: a held draft corrected by voice sets the bill, the money received and the parts cost", async () => {
  const w = await world();
  const first = await w.kit.say(w.token, {
    text: "Mehta ji ke yahan motor theek kiya 200 rupaye liye",
    source: "voice",
    hold: "true",
  });
  assert.ok(first.held);
  const fix = await w.kit.say(w.token, {
    text: "nahi nahi 200 nahi 300 liye, 400 parts ke the",
    source: "voice",
    hold: "true",
  });
  const job = fix.card?.kind === "saved" ? fix.card.job : null;
  assert.deepEqual([job?.total, job?.paid, job?.cost], [300, 300, 400], fix.reply?.en);
});

test("default paid: a payment on an existing job is still a payment", async () => {
  const w = await world();
  const r = await w.preview("Rane ji ke 500 aur mile");
  const j = r.card?.kind === "saved" ? r.card.job : null;
  assert.equal(j?.total, 7500);
  assert.equal(j?.paid, 2500);
});
