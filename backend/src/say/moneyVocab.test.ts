import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLO_CTX } from "./fixtures.ts";
import { parse } from "./parser.ts";

// [sentence, bill, received now, what the worker spent]: the same money said in other words (received, bill, due and
// cost words in Hindi, Hinglish, English and Devanagari, in other orders and with fillers).
const CASES: [string, number, number, number][] = [
  [
    "Rao ji ka fan, motor 400 lagey, capacitor 90 laga, switch 60 ki lagi, bill 1500 lungi, 1000 jama kiya",
    1500,
    1000,
    550,
  ],
  [
    "Rao ji ka AC, gas 800 kharch hua, filter 150 kharida, bill 2500 banta hai, 2000 le liye, 500 dena hai",
    2500,
    2000,
    950,
  ],
  [
    "Rao ji ka pump, coil 700 ka aaya, bearing 200 ki aayi, 2000 lenge, 1500 aaye, 500 baaki hai",
    2000,
    1500,
    900,
  ],
  [
    "Rao ji's cooler, pump cost me 300, motor cost me 700, pad cost me 200, bill 2500, got 1500, balance 1000",
    2500,
    1500,
    1200,
  ],
  [
    "राव जी का पंखा, मोटर 400 का आया, स्विच 60 की आई, कैपेसिटर 90 लगे, टोटल 1500 लूँगी, 1000 जमा किए",
    1500,
    1000,
    550,
  ],
  [
    "Rao ji ka TV, panel 3000 ka laga, board 900 ka laga, 6500 lunga, 4000 de diye, 2500 bakaya",
    6500,
    4000,
    3900,
  ],
  [
    "Rao ji ki scooty, plug 80 ka, filter 140 ka, oil 400 ka laga, charged 1800, cash mila 800, udhaar 1000",
    1800,
    800,
    620,
  ],
  [
    "2500 lunga, 1000 advance mila, Rao ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage",
    2500,
    1000,
    710,
  ],
  [
    "haan toh Rao ji ke yahan wiring ke 500 lage aur switch board ke 350 lage, kul 2000 dena hai, 1200 de diye",
    2000,
    1200,
    850,
  ],
  [
    "Rao ji ka AC, pipe 1200 bought, stand 500 bought, gas 900 spent, charged 5000, received 3000, due 2000",
    5000,
    3000,
    2600,
  ],
  // held-out sentences written apart from the word lists above
  [
    "Aarti ji ke yahan AC ki gas ke 900 lage, capacitor ke 350 lage, filter ke 150 lage, 3000 lunga, 1000 mile",
    3000,
    1000,
    1400,
  ],
  [
    "Bharat ji ki bike mein chain ke 450 lage, clutch plate ke 700 laga, brake shoe ke 300 lagi, total 2500, 2500 mil gaye",
    2500,
    2500,
    1450,
  ],
  [
    "Chetan ji ka fridge theek kiya, compressor ka 1800 kharcha, gas ka 600 kharcha, 4500 bill banaya, 2000 le liye, 2500 baaki hai",
    4500,
    2000,
    2400,
  ],
  [
    "Dolly ji ka mixer theek kiya, jar 350 ka aaya, motor 900 ka aaya, 2000 charge kiya, poore mil gaye",
    2000,
    2000,
    1250,
  ],
  [
    "Eknath ji ke ghar wiring ki, wire 700 ki kharidi, switch 200 ke kharide, MCB 450 ka kharida, 3000 lene hain, 500 advance mila",
    3000,
    500,
    1350,
  ],
  [
    "Fatima ji ki washing machine, belt 250 lagi, bearing 600 lagi, 2200 bill, 1200 diye unhone, 1000 pending",
    2200,
    1200,
    850,
  ],
  [
    "I repaired Girish ji's scooter. The tyre cost me 800 and the tube cost me 150. I will charge 2000. He gave me 500 advance.",
    2000,
    500,
    950,
  ],
  [
    "Hari ji ka TV theek kiya, panel ke 2500 lage, charger ke 300 lage, bill 5000, 3000 received, 2000 due",
    5000,
    3000,
    2800,
  ],
  [
    "Indira ji ke yahan geyser ke 1200 lage, pipe ke 300 lage, valve ke 150 lage, 3500 lunga, 3500 mile",
    3500,
    3500,
    1650,
  ],
  [
    "Jignesh ji ki car mein brake pad 1500 laga, oil filter 300 laga, engine oil 900 laga, total 4000, 4000 cash mila",
    4000,
    4000,
    2700,
  ],
  [
    "Kavita ji ka cooler theek kiya, pump 400 ka aaya, motor 800 ka aaya, 2000 dena hai unko, abhi 500 diye",
    2000,
    500,
    1200,
  ],
  [
    "Lalit ji ka inverter, battery ke 6000 lage, wiring ke 400 lage, 8000 lunga, 3000 advance le liya",
    8000,
    3000,
    6400,
  ],
  ["Mohan ji ke ghar fan ke 300 lage, light ke 150 lage, bill 1000, 1000 mile", 1000, 1000, 450],
  [
    "Nandini ji ke yahan plumbing ki, tap ke 250 lage, pipe ke 400 lage, elbow ke 80 lage, 1500 lunga, 700 mile, 800 baaki",
    1500,
    700,
    730,
  ],
  ["Om ji ki Activa, plug ke 150 lage, chain ke 500 lage, 1200 lunga, 600 advance", 1200, 600, 650],
  [
    "Pritam ji ka AC service kiya, gas 1000 lagi, 2500 charge kiya, 1500 mila, baaki 1000",
    2500,
    1500,
    1000,
  ],
  [
    "Qureshi ji ki bike, tyre ke 1400 lage, tube ke 200 lage, 2500 total, 2500 paid",
    2500,
    2500,
    1600,
  ],
  [
    "Ravi ji ka phone, screen ke 1800 lage, battery ke 600 lage, 3500 lunga, 1000 mile, 2500 pending",
    3500,
    1000,
    2400,
  ],
  ["Sunita ji ke yahan geyser ki coil ke 700 lage, 1800 lunga, 800 de diye unhone", 1800, 800, 700],
  [
    "Tarun ji ka fan, capacitor ke 100 lage, bearing ke 150 lage, 600 lunga, 600 mil gaye",
    600,
    600,
    250,
  ],
  ["Urmila ji ka mixer, jar ke 350 lage, 900 lunga, 400 aur de diye", 900, 400, 350],
  [
    "Vivek ji ki car, clutch plate 3500 laga, bearing 700 lagi, 7000 lunga, 2000 advance mila, 5000 baaki",
    7000,
    2000,
    4200,
  ],
];

for (const [text, bill, paid, cost] of CASES)
  test(`money words: ${text.slice(0, 48)}`, () => {
    const u = parse(text, SOLO_CTX);
    const got = u.paid_now ?? (u.fields.payment === "received" ? u.fields.amount : 0);
    assert.deepEqual([u.fields.amount, got, u.fields.parts_cost], [bill, paid, cost]);
  });
