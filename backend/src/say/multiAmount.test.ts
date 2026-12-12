import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

type Want = { customer: string; total: number; paid: number; cost: number; nCost?: number };

// Long job updates with 4 to 6 amounts, read by the rules alone (no model key in the kit).
const CASES: [string, string, Want][] = [
  [
    "M1",
    "I fixed Anita ji's brake, which cost me 200. I fixed her brake pad, which cost me 300. I fixed her tires, which cost me 400.",
    { customer: "Anita", total: 0, paid: 0, cost: 900, nCost: 3 },
  ],
  [
    "M2",
    "For Bhavna ji, I charged 3,000, and I have only received 2,500.",
    { customer: "Bhavna", total: 3000, paid: 2500, cost: 0 },
  ],
  [
    "M3",
    "I fixed Chitra ji's brake, which cost me 200. I fixed her brake pad, which cost me 300. I fixed her tires, which cost me 400. I charged 3,000, and I have only received 2,500.",
    { customer: "Chitra", total: 3000, paid: 2500, cost: 900, nCost: 3 },
  ],
  [
    "M4",
    "Divya ji's Swift. Brake cost me 200, brake pad cost me 300, tires cost me 400. I charged her 3000 and she paid 2500.",
    { customer: "Divya", total: 3000, paid: 2500, cost: 900, nCost: 3 },
  ],
  [
    "M5",
    "I repaired Esha ji's fridge. The compressor cost 1500, the gas cost 600, the relay cost 250. I charged 4000 and got 3000 cash.",
    { customer: "Esha", total: 4000, paid: 3000, cost: 2350, nCost: 3 },
  ],
  [
    "M6",
    "Farida ji's AC: filter cost 150, gas cost 800, capacitor cost 350. Bill is 2500, she paid 1500.",
    { customer: "Farida", total: 2500, paid: 1500, cost: 1300, nCost: 3 },
  ],
  [
    "M7",
    "Gita ji, changed 4 tyres, they cost me 3200, charged 4000, received 4000.",
    { customer: "Gita", total: 4000, paid: 4000, cost: 3200 },
  ],
  [
    "M8",
    "Hema ji ki gaadi mein brake theek kiya, 200 lage, brake pad badla, 300 lage, tyre badle, 400 lage, 3000 charge kiya, 2500 mile",
    { customer: "Hema", total: 3000, paid: 2500, cost: 900, nCost: 3 },
  ],
  [
    "M9",
    "Indu ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, 1000 advance mila",
    { customer: "Indu", total: 2500, paid: 1000, cost: 1610, nCost: 4 },
  ],
  [
    "M10",
    "Jaya ji ka fridge theek kiya, compressor 1500 ka, gas 600 ki, relay 250 ka, 4000 liye, 3000 mile, 1000 baaki",
    { customer: "Jaya", total: 4000, paid: 3000, cost: 2350, nCost: 3 },
  ],
  [
    "M11",
    "Kiran ji ki i20, tyre 3200 ke lage, wheel balancing 300 lage, total 5000 bana, 2000 advance liya, 3000 baaki hai",
    { customer: "Kiran", total: 5000, paid: 2000, cost: 3500, nCost: 2 },
  ],
  [
    "M12",
    "Lata ji ke ghar AC ki service ki, gas 800 lagi, filter 150 laga, total 2000, 1500 mile, 500 baaki",
    { customer: "Lata", total: 2000, paid: 1500, cost: 950, nCost: 2 },
  ],
  [
    "M13",
    "Meera sahab ki bike mein chain 450 ki, clutch plate 700 ki, brake shoe 300 ki laga, 2000 liye, poora mil gaya",
    { customer: "Meera", total: 2000, paid: 2000, cost: 1450, nCost: 3 },
  ],
  [
    "M14",
    "निशा जी की गाड़ी में ब्रेक ठीक किया 200 लगे, ब्रेक पैड बदला 300 लगे, टायर बदले 400 लगे, 3000 लिए, 2500 मिले",
    { customer: "Nisha", total: 3000, paid: 2500, cost: 900, nCost: 3 },
  ],
  [
    "M15",
    "ओमना जी के यहाँ पंखा 400 का, मिक्सर 250 का, स्विच 60 का, गीजर 900 का लगा, 2500 लूँगा, 1000 एडवांस मिला",
    { customer: "Omana", total: 2500, paid: 1000, cost: 1610, nCost: 4 },
  ],
  [
    "M16",
    "पद्मा जी का फ्रिज ठीक किया, कंप्रेसर 1500 का लगा, गैस 600 की, रिले 250 का, कुल 4000 लिए, 3000 मिले",
    { customer: "Padma", total: 4000, paid: 3000, cost: 2350, nCost: 3 },
  ],
  [
    "M17",
    "मैं क़मर जी के घर गया, उनका टीवी ठीक किया जिसके 500 लगे, पंखा ठीक किया जिसके 200 लगे, कूलर ठीक किया जिसके 300 लगे, टोटल 2000 लेने थे जिसमें से 1500 मिल गए",
    { customer: "Kamar", total: 2000, paid: 1500, cost: 1000, nCost: 3 },
  ],
  [
    "M18",
    "Rekha ji ka AC theek kiya, gas 800 lagi, nahi nahi gas 900 lagi, filter 150, bill 2500, 2000 mile",
    { customer: "Rekha", total: 2500, paid: 2000, cost: 1050, nCost: 2 },
  ],
  [
    "M19",
    "I charged Sudha ji 3,000 and received 2,500, my parts cost 900",
    { customer: "Sudha", total: 3000, paid: 2500, cost: 900 },
  ],
  [
    "M20",
    "Tara ji ko bill diya 3000 ka, unhone 2500 diye, 500 baaki, parts mein 900 laga",
    { customer: "Tara", total: 3000, paid: 2500, cost: 900 },
  ],
  [
    "M21",
    "Uma ji: total 3000, paid 2500, due 500, parts 200 plus 300 plus 400",
    { customer: "Uma", total: 3000, paid: 2500, cost: 900 },
  ],
  [
    "M22",
    "Tyre ke 400 lage, wiring ke 250 lage, battery ke 3200 lagi, charge 5000, mile 5000, Vimla ji ka kaam",
    { customer: "Vimla", total: 5000, paid: 5000, cost: 3850, nCost: 3 },
  ],
  [
    "M23",
    "I replaced Yamini ji's mixer jar, which cost me 350. I replaced the motor, which cost me 900. I charged 2,000 and she paid in full.",
    { customer: "Yamini", total: 2000, paid: 2000, cost: 1250, nCost: 2 },
  ],
  [
    "M24",
    "Went to Zeenat ji's shop. Changed the switch board, cost me 450, changed the wiring, cost me 700, charged 2,500, he paid 1,000 now and the rest tomorrow.",
    { customer: "Zeenat", total: 2500, paid: 1000, cost: 1150, nCost: 2 },
  ],
];

test("a long sentence with several amounts saves the right total, received and costs", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const bad: string[] = [];
  for (const [id, text, w] of CASES) {
    kit.clock.advance(5 * 60_000);
    const before = Number(
      (await kit.db.query<{ m: number }>("SELECT coalesce(max(id),0) AS m FROM job_update"))[0]?.m,
    );
    await kit.say(token, { text });
    const up = (
      await kit.db.query<{ job_id: number }>(
        "SELECT job_id FROM job_update WHERE id > $1 ORDER BY id",
        [before],
      )
    )[0];
    if (!up) {
      bad.push(`${id}: not saved`);
      continue;
    }
    const j = (
      await kit.db.query<{
        total: number;
        paid: number;
        name: string;
        cost: number;
        cu: number;
        n: number;
      }>(
        `SELECT j.total, j.paid, c.name,
                coalesce((SELECT sum(amount) FROM job_item i WHERE i.job_id=j.id AND i.kind='cost' AND i.deleted_at IS NULL),0) AS cost,
                coalesce((SELECT sum(u.amount) FROM job_update u WHERE u.job_id=j.id AND u.amount_kind='cost' AND u.deleted_at IS NULL),0) AS cu,
                (SELECT count(*) FROM job_item i WHERE i.job_id=j.id AND i.kind='cost' AND i.deleted_at IS NULL) AS n
           FROM job j LEFT JOIN customer c ON c.id=j.customer_id WHERE j.id=$1`,
        [up.job_id],
      )
    )[0];
    const off: string[] = [];
    if (
      !String(j?.name ?? "")
        .toLowerCase()
        .startsWith(w.customer.toLowerCase())
    )
      off.push(`name ${j?.name}`);
    if (Number(j?.total ?? 0) !== w.total) off.push(`total ${j?.total}`);
    if (Number(j?.paid ?? 0) !== w.paid) off.push(`paid ${j?.paid}`);
    if (Math.max(Number(j?.cost ?? 0), Number(j?.cu ?? 0)) !== w.cost) off.push(`cost ${j?.cost}`);
    if (w.nCost !== undefined && Number(j?.n ?? 0) !== w.nCost) off.push(`items ${j?.n}`);
    if (off.length) bad.push(`${id}: ${off.join(", ")}`);
  }
  assert.deepEqual(bad, []);
});
