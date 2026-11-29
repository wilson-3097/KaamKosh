// Several tasks in one sentence, each with its own cost (and maybe price), and the job's total charge. Every row asserts
// the task names, what each cost, what each was charged, the total, the sum of the costs and the profit.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLO_CTX } from "./fixtures.ts";
import { parse } from "./parser.ts";

type Task = [name: string, cost: number | null, charged?: number];
type Row = {
  say: string;
  tasks: Task[];
  total: number | null;
  /** The sum of the costs; null when no cost is kept (held sentences). */
  parts?: number | null;
  /** Several tasks with amounts that cannot be told apart: nothing is totalled and the speaker is asked. */
  unclear?: true;
};

const lower = (s: string) => s.toLowerCase();

function check(row: Row) {
  const u = parse(row.say, SOLO_CTX);
  const said = `"${row.say}"`;
  assert.equal(u.intent, "update_job", said);
  if (row.unclear) {
    assert.equal(u.amount_unclear, true, said);
    assert.equal(u.fields.amount, null, `${said}: no total is guessed`);
    assert.equal(u.fields.parts_cost, null, said);
    assert.equal(u.cost_items, undefined, said);
    assert.equal(u.items, undefined, said);
    return;
  }
  assert.equal(u.amount_unclear, undefined, said);
  assert.deepEqual(
    (u.cost_items ?? []).map((c) => [lower(c.description), c.amount]),
    row.tasks.filter((t) => t[1] !== null).map((t) => [lower(t[0]), t[1]]),
    `${said}: each task with its cost`,
  );
  const charged = row.tasks.filter((t) => t[2] !== undefined);
  assert.deepEqual(
    (u.items ?? []).map((c) => [lower(c.description), c.amount]),
    charged.map((t) => [lower(t[0]), t[2]]),
    `${said}: each task with its price`,
  );
  assert.equal(u.fields.amount, row.total, `${said}: total charged`);
  const costs = row.tasks.reduce((n, t) => n + (t[1] ?? 0), 0);
  assert.equal(u.fields.parts_cost, row.parts === undefined ? costs : row.parts, `${said}: costs`);
  if (row.total !== null && u.fields.parts_cost !== null)
    assert.equal(
      (u.fields.amount ?? 0) - u.fields.parts_cost,
      row.total - costs,
      `${said}: profit`,
    );
}

const rows: Row[] = [
  // English
  {
    say: "Went to sharma ji house, fixed fan costed me 500, repaired TV costed me 1000, fixed a mixer for 100 and I will charge him 2000.",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "Went to Gupta ji house, fixed the fan, it cost me 500, repaired the TV, it cost me 1000, charge him 2000",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2000,
  },
  {
    say: "Repaired the washing machine costed me 1800, replaced the geyser element costed me 350, I will charge him 3000",
    tasks: [
      ["washing machine", 1800],
      ["replaced geyser element", 350],
    ],
    total: 3000,
  },
  {
    say: "Fixed fan costed me 400, repaired the mixer costed me 250, changed the switch costed me 60 and fixed the TV remote costed me 90, charge 1500",
    tasks: [
      ["fan", 400],
      ["mixer", 250],
      ["changed switch", 60],
      ["TV remote", 90],
    ],
    total: 1500,
  },
  {
    say: "costed me 700 for the AC gas, costed me 150 for the pipe, costed me 80 for the tape, will charge 1500",
    tasks: [
      ["AC gas", 700],
      ["pipe", 150],
      ["tape", 80],
    ],
    total: 1500,
  },
  {
    say: "fixed fan charged 800 costed me 300, fixed TV charged 1200 costed me 400",
    tasks: [
      ["fan", 300, 800],
      ["TV", 400, 1200],
    ],
    total: 2000,
  },
  {
    say: "fixed fan costed me 900, repaired TV costed me 1100, I will charge him 1500",
    tasks: [
      ["fan", 900],
      ["TV", 1100],
    ],
    total: 1500,
  },
  {
    say: "fixed fan costed me 500, repaired TV costed me 1000",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: null,
  },
  {
    say: "fixed the light, repaired fan costed me 300, repaired TV costed me 700, charge 1500",
    tasks: [
      ["fan", 300],
      ["TV", 700],
    ],
    total: 1500,
  },
  {
    say: "fixed fan costed me five hundred, repaired TV costed me one thousand, charge him two thousand",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2000,
  },
  {
    say: "um fixed fan costed me 500, matlab repaired TV costed me 1000, uh charge 2000",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2000,
  },
  {
    say: "I spent 500 on the fan, spent 1000 on the TV, spent 100 on the mixer, total bill 2000",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "fixed fan costed me 500 repaired TV costed me 1000 fixed mixer costed me 100 charge 2000",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "Went to Rao ji house, fixed fan costed me 500, repaired TV costed me 1000, labour 500, I will charge him 2500",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2500,
  },
  // Hinglish
  {
    say: "Sharma ji ke ghar gaya tha, fan ke 500 lage, TV ke 1000 lage, mixer ke 100 lage, main unse 2000 loonga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "fan mein 500 lag gaye, TV pe 1000 kharcha hua, mixer ke 100 lage, total 2000 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "fan ka saamaan 500 ka aaya, TV ka saamaan 1000 ka aaya, 1800 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 1800,
  },
  {
    say: "fan 500 ka maal aaya, TV 1000 ka maal aaya, mixer 100 ka maal aaya, 2000 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "paanch sau lage fan mein, hazaar lage TV mein, total do hazaar lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2000,
  },
  {
    say: "fan ke paanch sau lage, TV ke ek hazaar lage, mixer ke sau lage, do hazaar lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "fan 500 lage TV 1000 lage mixer 100 lage total 2000 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "fan theek kiya 800 charge kiya, mujhe 300 lage, TV theek kiya 1200 charge kiya, 400 lage",
    tasks: [
      ["fan", 300, 800],
      ["TV", 400, 1200],
    ],
    total: 2000,
  },
  {
    say: "fan ki repair ka 300 lage aur 600 charge kiya, TV ka 800 lage aur 1500 charge kiya",
    tasks: [
      ["fan repair", 300, 600],
      ["TV", 800, 1500],
    ],
    total: 2100,
  },
  {
    say: "Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga",
    tasks: [
      ["fan", 400],
      ["mixer", 250],
      ["switch", 60],
      ["geyser", 900],
    ],
    total: 2500,
  },
  {
    say: "fan ke 900 lage, TV ke 1100 lage, 1500 lunga",
    tasks: [
      ["fan", 900],
      ["TV", 1100],
    ],
    total: 1500,
  },
  {
    say: "geyser theek kiya, fan ke 300 lage, TV ke 700 lage, 1500 lunga",
    tasks: [
      ["fan", 300],
      ["TV", 700],
    ],
    total: 1500,
  },
  {
    say: "mixer ke 100 lage, fan ke 500 lage, aur TV ke 1000 lage, bill 1800 hai",
    tasks: [
      ["mixer", 100],
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 1800,
  },
  {
    say: "um fan ke 500 lage, matlab TV ke 1000 lage, aur mixer ke 100 lage, kul milake 2000 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  {
    say: "visit charge 200, fan ke 500 lage, TV ke 1000 lage, 2000 lunga",
    tasks: [
      ["fan", 500],
      ["TV", 1000],
    ],
    total: 2000,
  },
  // Some tasks with a cost, some with a price
  {
    say: "fan theek kiya 800 charge kiya, mujhe 300 lage, TV theek kiya 1200 charge kiya",
    tasks: [
      ["fan", 300, 800],
      ["TV", null, 1200],
    ],
    total: 2000,
  },
  {
    say: "fixed fan costed me 300 charged 800, fixed TV charged 1200",
    tasks: [
      ["fan", 300, 800],
      ["TV", null, 1200],
    ],
    total: 2000,
  },
  {
    say: "fan ke 300 lage aur 800 charge kiya, TV ke 1200 charge kiya",
    tasks: [
      ["fan", 300, 800],
      ["TV", null, 1200],
    ],
    total: 2000,
  },
  // Hindi
  {
    say: "पंखा ठीक किया 500 लगे, टीवी रिपेयर 1000 लगे, मिक्सर 100 का सामान आया, उनसे 2000 लूंगा",
    tasks: [
      ["पंखा", 500],
      ["टीवी रिपेयर", 1000],
      ["मिक्सर", 100],
    ],
    total: 2000,
  },
  {
    say: "शर्मा जी के घर गया, पंखा ठीक किया 500 खर्चा हुआ, टीवी ठीक किया 1000 खर्चा हुआ, 2000 बिल बनाऊंगा",
    tasks: [
      ["पंखा", 500],
      ["टीवी", 1000],
    ],
    total: 2000,
  },
  {
    say: "पंखे के 500 लगे, टीवी के 1000 लगे, मिक्सर के 100 लगे, कुल 2000 लूंगा",
    tasks: [
      ["पंखे", 500],
      ["टीवी", 1000],
      ["मिक्सर", 100],
    ],
    total: 2000,
  },
  {
    say: "गुप्ता जी के यहाँ पंखे के 400 लगे, मिक्सर के 250 लगे, स्विच के 60 लगे, गीजर के 900 लगे, कुल 2500 लूंगा",
    tasks: [
      ["पंखे", 400],
      ["मिक्सर", 250],
      ["स्विच", 60],
      ["गीजर", 900],
    ],
    total: 2500,
  },
  {
    say: "पंखे के 900 लगे, टीवी के 1100 लगे, 1500 लूंगा",
    tasks: [
      ["पंखे", 900],
      ["टीवी", 1100],
    ],
    total: 1500,
  },
  {
    say: "पंखे के पाँच सौ लगे, टीवी के हज़ार लगे, मिक्सर के सौ लगे, दो हज़ार लूंगा",
    tasks: [
      ["पंखे", 500],
      ["टीवी", 1000],
      ["मिक्सर", 100],
    ],
    total: 2000,
  },
  {
    say: "fan ke 500 lage, टीवी के 1000 लगे, mixer के 100 लगे, total 2000 लूंगा",
    tasks: [
      ["fan", 500],
      ["टीवी", 1000],
      ["mixer", 100],
    ],
    total: 2000,
  },
  // Held: the amounts cannot be told apart, so nothing is totalled
  {
    say: "fixed fan costed me 500, repaired TV for 1000, mixer for 100",
    tasks: [],
    total: null,
    unclear: true,
  },
  {
    say: "fan ke 500 lage, TV ke 1000, mixer ke 100 lage",
    tasks: [],
    total: null,
    unclear: true,
  },
  {
    say: "fan ke 500 lage, TV ke 1000 lage, mixer ke 100 lage, 2000 lunga, 3000 lunga",
    tasks: [],
    total: null,
    unclear: true,
  },
  {
    say: "fan ke 500 lage, TV ke 1000 lage, 100 discount, total 2000",
    tasks: [],
    total: null,
    unclear: true,
  },
  {
    say: "fixed fan costed me 500, repaired TV costed me 1000, fixed mixer costed me 100, charge him 2000, paid 1000 cash",
    tasks: [],
    total: null,
    unclear: true,
  },
  {
    say: "fixed fan costed me 500, repaired TV costed me 1000, 2000",
    tasks: [],
    total: null,
    unclear: true,
  },
];

for (const row of rows) test(`tasks: ${row.say}`, () => check(row));

test("an amount is used once: a cost is never also a price, and none is lost", () => {
  const u = parse(
    "Went to sharma ji house, fixed fan costed me 500, repaired TV costed me 1000, fixed a mixer for 100 and I will charge him 2000.",
    SOLO_CTX,
  );
  assert.equal(u.items, undefined);
  assert.equal(u.fields.amount, 2000);
  assert.equal(u.fields.parts_cost, 1600);
  assert.equal((u.fields.amount ?? 0) - (u.fields.parts_cost ?? 0), 400, "profit of the example");
});

test("one task with one cost is still read the older way", () => {
  const u = parse("fan ka capacitor badla, 120 ka aaya, 800 charge kiya", SOLO_CTX);
  assert.equal(u.cost_items, undefined);
  assert.equal(u.fields.amount, 800);
  assert.equal(u.fields.parts_cost, 120);
});

test("money received beside the tasks is kept as a payment, the total and the costs stay", () => {
  const rows: [string, number | undefined][] = [
    ["fixed fan costed me 500, TV costed me 1000, charge 2000, 500 advance liya", 500],
    ["fan ke 500 lage, TV ke 1000 lage, 2000 lunga, 800 abhi mile", 800],
    ["fan ke 500 lage, TV ke 1000 lage, 2000 lunga, 500 baaki", 1500],
    ["fan ke 500 lage, TV ke 1000 lage, 2000 lunga, 1500 UPI se mile", 1500],
  ];
  for (const [say, paid] of rows) {
    const u = parse(say, SOLO_CTX);
    assert.deepEqual(
      [u.fields.amount, u.fields.parts_cost, u.paid_now, u.cost_items?.length],
      [2000, 1500, paid, 2],
      say,
    );
  }
});

test("Hindi 'jiske N lage' names each cost by its task, not by the linking word", () => {
  const u = parse(
    "शर्मा जी के घर गया था एक पंखा ठीक किया जिसके 500 लगे और एक टीवी ठीक किया जिसके 400 लगे",
    SOLO_CTX,
  );
  assert.deepEqual(
    (u.cost_items ?? []).map((c) => [c.description, c.amount]),
    [
      ["पंखा", 500],
      ["टीवी", 400],
    ],
  );
  assert.equal(u.fields.work_done?.includes("जिसके"), false);
});

test("'Went to Rane ji house' names a new customer and leaves the lead-in out of the work", () => {
  const u = parse(
    "Went to Rane ji house, fixed fan costed me 500, repaired TV costed me 1000, fixed a mixer for 100 and I will charge him 2000",
    SOLO_CTX,
  );
  assert.equal(u.target.customer_said, "Rane ji");
  assert.equal(u.fields.work_done, "fixed fan, repaired TV, fixed a mixer");
  assert.equal(u.fields.amount, 2000);
  assert.equal(
    parse("I visited Verma ji, fixed the fan, 500", SOLO_CTX).target.customer_said,
    "Verma ji",
  );
});
