// "<task>, <charge>, parts <cost>" once per task, then who paid how much (the pitch deck's headline sentence).
import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLO_CTX } from "./fixtures.ts";
import { parse } from "./parser.ts";

const T3 = ["Fan swapped", "New MCB", "Switchboard rewired"];
const HI3 = ["fan badla", "Naya MCB", "Switchboard rewire"];

type Row = [say: string, names: string[], charges: number[], costs: number[], paid: number];
const ROWS: Row[] = [
  [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. Switchboard rewired, 900, parts 300. He paid 1500.",
    T3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji. Fan swapped, 1,200, parts 700. New MCB, 450, parts 250. Switchboard rewired, 900, parts 300. He paid 1,500.",
    T3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. Switchboard rewired, 900, parts 300. He paid 1500 advance.",
    T3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. Switchboard rewired, 900, parts 300. Paid 1,500.",
    T3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji. Fan swapped, 1200, parts cost 700. New MCB, 450, parts cost 250. Switchboard rewired, 900, parts cost 300. She paid 1500.",
    T3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji ke yahan fan badla 1200, parts 700. Naya MCB 450, parts 250. Switchboard rewire 900, parts 300. Unhone 1500 diye.",
    HI3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji ke yahan fan badla 1200, parts 700. Naya MCB 450, parts 250. Switchboard rewire 900, parts 300. Usne 1500 de diye.",
    HI3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji ke yahan fan badla 1200, saamaan 700. Naya MCB 450, saamaan 250. Switchboard rewire 900, saamaan 300. Wo 1500 de diye.",
    HI3,
    [1200, 450, 900],
    [700, 250, 300],
    1500,
  ],
  [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. He paid 1000.",
    T3.slice(0, 2),
    [1200, 450],
    [700, 250],
    1000,
  ],
  [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. Switchboard rewired, 900, parts 300. Tube light fitted, 300, parts 100. He paid 1500.",
    [...T3, "Tube light fitted"],
    [1200, 450, 900, 300],
    [700, 250, 300, 100],
    1500,
  ],
];

for (const [say, names, charges, costs, paid] of ROWS)
  test(`per-task charge and parts, then the payment: ${say.slice(0, 60)}`, () => {
    const u = parse(say, SOLO_CTX);
    const bill = charges.reduce((a, b) => a + b, 0);
    assert.equal(u.intent, "update_job");
    assert.equal(u.amount_unclear, undefined);
    assert.equal(u.fields.amount, bill);
    assert.equal(
      u.fields.parts_cost,
      costs.reduce((a, b) => a + b, 0),
    );
    assert.deepEqual(
      u.items,
      names.map((description, i) => ({ description, amount: charges[i] })),
    );
    assert.deepEqual(
      u.cost_items,
      names.map((description, i) => ({ description, amount: costs[i] })),
    );
    assert.equal(u.paid_now, paid);
    assert.equal(u.fields.work_done, names.join(", "));
  });

test("the whole bill said as paid is received in full", () => {
  const u = parse(
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. He paid 1650.",
    SOLO_CTX,
  );
  assert.equal(u.fields.amount, 1650);
  assert.equal(u.fields.payment, "received");
  assert.equal(u.paid_now, undefined);
});

test("more paid than the bill, or the speaker paying, is not read as money received", () => {
  for (const say of [
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. He paid 5000.",
    "Rathi ji. Fan swapped, 1200, parts 700. New MCB, 450, parts 250. I paid 500.",
  ])
    assert.equal(parse(say, SOLO_CTX).paid_now, undefined, say);
});

test("the payment said first, before the tasks (30 Nov)", () => {
  for (const say of [
    "Rathi ji, 1500 advance mila. Fan swapped, 1,200, parts 700. New MCB, 450, parts 250.",
    "He paid 1,500 advance. Fan swapped, 1,200, parts 700. New MCB, 450, parts 250.",
    "Rathi ji. He paid 1500. Fan swapped, 1200, parts 700. New MCB, 450, parts 250.",
    "Rathi ji, unhone 1500 diye. Fan swapped, 1200, parts 700. New MCB, 450, parts 250.",
  ]) {
    const u = parse(say, SOLO_CTX);
    assert.equal(u.intent, "update_job", say);
    assert.equal(u.fields.amount, 1650, say);
    assert.equal(u.paid_now, 1500, say);
    assert.equal(u.fields.parts_cost, 950, say);
    assert.deepEqual(
      u.items,
      [
        { description: "Fan swapped", amount: 1200 },
        { description: "New MCB", amount: 450 },
      ],
      say,
    );
    assert.equal(u.fields.work_done, "Fan swapped, New MCB", say);
  }
  // a bare amount first is not said to be money received: held, never guessed
  const bare = parse(
    "Rathi ji, 1500. Fan swapped, 1,200, parts 700. New MCB, 450, parts 250.",
    SOLO_CTX,
  );
  assert.equal(bare.paid_now, undefined);
  assert.equal(
    parse("I paid 500. Fan swapped, 1200, parts 700. New MCB, 450, parts 250.", SOLO_CTX).paid_now,
    undefined,
  );
});

// The demo's simple form (30 Nov): each part's cost, then one bill and what was paid. Speech gives no commas.
test("parts per task, then 'I charged 3,000, he paid 1,500', with and without commas, and in Hindi script", () => {
  for (const [say, names] of [
    [
      "Rathi ji. Fan swapped, parts 700. New MCB, parts 250. Switchboard rewired, parts 300. I charged 3,000, he paid 1,500.",
      ["Fan swapped", "New MCB", "Switchboard rewired"],
    ],
    [
      "Rathi ji fan swapped parts 700 new MCB parts 250 switchboard rewired parts 300 I charged 3000 he paid 1500",
      ["fan swapped", "new MCB", "switchboard rewired"],
    ],
    [
      "Rathi ji. Fan swapped, parts 700. New MCB, parts 250. Switchboard rewired, parts 300. Total I charged 3,000, of which he paid 1,500.",
      ["Fan swapped", "New MCB", "Switchboard rewired"],
    ],
    [
      "Rathi ji ke yahan fan badla parts 700 naya MCB lagaya parts 250 switchboard rewire kiya parts 300 total 3000 charge kiya 1500 mil gaye",
      ["fan", "naya MCB", "switchboard rewire"],
    ],
    [
      "राठी जी फैन बदला पार्ट्स 700 नया एमसीबी पार्ट्स 250 स्विचबोर्ड रिवायर पार्ट्स 300 टोटल 3000 चार्ज किया 1500 मिले",
      ["फैन", "नया एमसीबी", "स्विचबोर्ड रिवायर"],
    ],
  ] as const) {
    const u = parse(say, SOLO_CTX);
    assert.equal(u.intent, "update_job", say);
    assert.equal(u.fields.amount, 3000, say);
    assert.equal(u.fields.parts_cost, 1250, say);
    assert.equal(u.paid_now, 1500, say);
    assert.deepEqual(
      u.cost_items?.map((c) => [c.description, c.amount]),
      names.map((n, i) => [n, [700, 250, 300][i]]),
      say,
    );
  }
});

// "<costs>, X lena hai jisme se 1500 le chuka hoon": the total, then part of it already taken (30 Nov).
test("costs, then 'lena hai jisme se N le chuka hoon', is read, not held as unclear", () => {
  for (const say of [
    "Verma ji ke yahan fan ke 400 lage mixer ke 250 lage switch ke 60 lage geyser ke 900 lage 2500 lena hai jisme se 1500 le chuka hoon",
    "वर्मा जी के यहां 400 लगे रेगुलेटर खराब था मिक्सर के 250 लगे नया लगाया 60 रुपए लगे गीजर के 900 लगे ढाई हजार लेना है जिसमें से 1500 ले चुका हूं",
  ]) {
    const u = parse(say, SOLO_CTX);
    assert.equal(u.amount_unclear, undefined, say);
    assert.equal(u.fields.amount, 2500, say);
    assert.equal(u.paid_now, 1500, say);
  }
});

test("undo, as said and as the speech engine hears it ('gandu'), in English and Hindi script", () => {
  for (const say of [
    "undo",
    "undo it",
    "undo the last job",
    "undo the last job please",
    "undo kar do",
    "gandu",
    "अनडू",
    "अनडू करो",
    "गंडू",
    "गांडू",
  ])
    assert.equal(parse(say, SOLO_CTX).intent, "undo", say);
});

// Real sentences from the trace (30 Nov): "N lage" is the cost, a bare "liya" after an amount is money taken,
// and Chrome hears "के साठ लगे" (60) as "के साथ लगे".
test("'N lage, M liya' is cost N and charge M received; 'के साथ लगे' is 60", () => {
  for (const say of [
    "पाटिल जी के घर गया और उनका TV ठीक किया, 500 लगे, 1000 लिया।",
    "Patil ji ke ghar TV theek kiya, 500 lage, 1000 liya",
    "Patil ji ke ghar TV theek kiya 500 lage 1000 liye",
  ]) {
    const u = parse(say, SOLO_CTX);
    assert.equal(u.amount_unclear, undefined, say);
    assert.equal(u.fields.amount, 1000, say);
    assert.equal(u.fields.parts_cost, 500, say);
    assert.equal(u.fields.payment, "received", say);
  }
  const v = parse(
    "वर्मा जी के घर गया था 400 लगे मिक्सर के 250 लगे स्विच के साथ लगे गीजर के 900 लगे ढाई हजार ले लिया",
    SOLO_CTX,
  );
  assert.equal(v.fields.parts_cost, 1610);
  assert.equal(v.fields.amount, 2500);
});

test("the wake phrase is not part of the sentence, however it is spelled", async () => {
  const { stripWake } = await import("../routes/say.ts");
  for (const [said = "", left] of [
    ["Hey KaamKosh, yeh job galti se bana, hata do.", "yeh job galti se bana, hata do."],
    ["Hey Kamkosh, undo the last job.", "undo the last job."],
    ["हे कामकोष यह जॉब गलती से बना हटा दो", "यह जॉब गलती से बना हटा दो"],
    ["hey kaam kosh undo", "undo"],
    ["Hey KaamKosh", "Hey KaamKosh"],
  ])
    assert.equal(stripWake(said ?? ""), left);
  assert.equal(
    parse(stripWake("Hey KaamKosh, yeh job galti se bana, hata do."), SOLO_CTX).intent,
    "remove_job",
  );
});

// What Chrome really wrote for the demo's first line (30 Nov trace): "पार्ट" singular, "1.500", and "15000" for 1500.
test("the Rathi line as Chrome hears it: singular पार्ट, 1.500 and a stray zero", () => {
  for (const say of [
    "राठी जी के यहां फन बदला पार्ट्स 700 एमसी लगाया पार्ट 300 3000 का बिल 1500 मिले",
    "राठी जी के यहां फन बदला पार्ट्स 700 एमसी लगाया पार्ट 300 3000 का बिल 1.500 मिले",
    "राठी जी के यहां फन बदला पार्ट्स 700 एमसी लगाया पार्ट 300 3000 का बिल 15000 मिले",
    "Rathi ji ke yahan fan badla part 700 MCB lagaya part 300 3000 ka bill 15000 mile",
  ]) {
    const u = parse(say, SOLO_CTX);
    assert.equal(u.amount_unclear, undefined, say);
    assert.equal(u.fields.amount, 3000, say);
    assert.equal(u.fields.parts_cost, 1000, say);
    assert.equal(u.paid_now, 1500, say);
  }
});

test("normHeard fixes Chrome's writing once, at the door, and is idempotent (the checks read the same text)", async () => {
  const { normHeard } = await import("./parser.ts");
  const said = "स्विच के साथ लगे गीजर के 900 लगे 3000 का बिल 15000 मिले 1.500";
  const fixed = normHeard(said);
  assert.equal(fixed, "स्विच के 60 लगे गीजर के 900 लगे 3000 का बिल 1500 मिले 1500");
  assert.equal(normHeard(fixed), fixed);
});
