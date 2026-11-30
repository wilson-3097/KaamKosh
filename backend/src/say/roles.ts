// What each amount of an update is, read from the words beside it: the bill, a task's price, money paid, money still
// due, or an advance. "charged 2500, he paid 1700, 800 is pending" is a bill of 2500 with 1700 paid; "Rs 5050 ka bill,
// 3100 mile, 1950 baaki" the same with Hindi words; "fridge ke 800, TV ke 3200, 4000 lunga" two prices and their bill.
// All or nothing: every amount must have one role and the roles must add up (the paid part and the due make the
// bill, the prices make the bill), else null and the older readers answer. The costs are read before (parser.ts).
import { CURRENCY, matchAt, PENDING, type Phrase, phrases, RECEIVED, THINGS } from "./lexicon.ts";
import type { Num, Tok } from "./numbers.ts";

type Role = "bill" | "price" | "kaam" | "paid" | "due" | "advance" | "spent";
export type Roles = {
  /** The bill, when the sentence gives one (said, or the prices' sum); null for an advance alone. */
  bill: number | null;
  /** The number said as the bill, when one was. */
  billNum: Num | null;
  /** Money paid now: all of the bill when it equals it. */
  paid: number | null;
  items: { description: string; amount: number }[] | null;
  priceNums: Num[];
  /** "fan mein 500 lage", "1150 lage" beside a bill: what a task cost, with the words that said it. */
  spent: { num: Num; span: { start: number; end: number } }[];
  /** How many amounts were said as paid (or advance) and as due. */
  paidSaid: number;
  /** A price said with "for" ("fixed fan for 400"): a cost too, in some mouths. */
  priceByFor: boolean;
  /** A payment said with who paid or who took it ("he paid", "took", "mile"), not a bare "paid 1000" (paid by whom?). */
  paidPlain: boolean;
  advanceSaid: number;
  dueSaid: number;
  /** Every amount the roles used, the bill (or what stands for it) first. */
  order: Num[];
  /** Tokens that only say the money: never work text. */
  drop: Set<number>;
};

const BILL_BEFORE = phrases(
  "charged, charged him, charged her, charge, charge him, i will charge him, will charge him, i will charge, bill, bill is, bill was, the bill is, the bill was, total, total bill, kul, final",
  "बिल, टोटल, कुल",
);
const BILL_AFTER = phrases(
  "ka bill, ka bill bana, ka bill banaya, ki bill, charge kiya, charge kiye, charge kar diya, lunga, loonga, lenge, bola, bataya, ka total, total",
  "का बिल, का बिल बना, चार्ज किया, लूँगा, लूंगा, लेंगे, बोला, बताया, का टोटल",
);
const PAID_BEFORE = phrases(
  "took, i took, got, i got, received, i received, collected, he paid, she paid, they paid, he paid me, he gave, he gave me, he gave only, she gave, paid, unhone, usne, unse",
  "उन्होंने, उसने, उनसे",
);
const PAID_AFTER = phrases("diye, diya, de diye, de diya, received, paid", "दिए, दिया, दे दिए");
const DUE_BEFORE = phrases("baaki, baki, balance, remaining, pending, due", "बाकी, बचा");
const DUE_AFTER = [
  ...PENDING,
  ...phrases(
    "is pending, still due, is due, due, pending hai, baaki hai, baki hai, baad mein, baad me, later, is remaining, is balance",
    "बाकी है, बाद में",
  ),
];
// "N lage", "fan mein N lage": what it cost, when another amount says the bill or the money taken
const SPENT_AFTER = phrases("lage, laga, lagi, lag gaye, lag gaya", "लगे, लगा, लगी, लग गए, लग गया");
const ADVANCE = phrases("advance, as advance, in advance", "एडवांस");
const PRICE_AFTER = phrases("for that, for it, for this", "");
const PRICE_BEFORE = phrases("uske, iske, jiske, for", "उसके, इसके, जिसके");
const KAAM_AFTER = phrases("ka kaam, ka kaam kiya, rupaye ka kaam, ki repair", "का काम");
// Words that may stand between a phrase and its number ("bill was 4600", "he gave me only 1500")
const LINK = new Set(
  "is was me only the him her rs rupees rupaye mujhe ne hai tha thi to of for around about है था ने".split(
    " ",
  ),
);
// Words of a price's task that are not the task
const NOISE = new Set(
  "i he his her the a and aur then phir fir so um uh achha haan toh dekho also ne ko ka ke ki se mein uske iske charged charge for that it this rs rupees rupaye fixed repaired replaced changed serviced kiya kar diya theek badla repair change और के का की उसके फिर ठीक किया किए किये करने कर दिया बदला जिसके इसके जिसमें इसमें लगे लगा लगी गया गई था थी मैं मैंने घर उसका उसकी इसका इसकी ने को से में मुझे".split(
    " ",
  ),
);

const before = (tokens: Tok[], n: Num, list: Phrase[]): number[] | null => {
  const clause = tokens[n.start]?.clause;
  let p = n.start - 1;
  const links: number[] = [];
  for (let k = 0; k < 3 && p >= 0 && tokens[p]?.clause === clause; k++) {
    for (let len = 4; len >= 1; len--)
      if (p - len + 1 >= 0 && matchAt(tokens, p - len + 1, list) === len)
        return [...range(p - len + 1, p + 1), ...links];
    if (!LINK.has(tokens[p]?.norm ?? "")) return null;
    links.push(p);
    p--;
  }
  return null;
};
const after = (tokens: Tok[], n: Num, list: Phrase[]): number[] | null => {
  const clause = tokens[n.start]?.clause;
  let p = n.end + matchAt(tokens, n.end, CURRENCY);
  const skipped = range(n.end, p);
  for (let k = 0; k < 2 && tokens[p]?.clause === clause; k++) {
    const len = matchAt(tokens, p, list);
    if (len > 0) return [...skipped, ...range(p, p + len)];
    if (!LINK.has(tokens[p]?.norm ?? "")) return null;
    skipped.push(p);
    p++;
  }
  return null;
};

// "charged 1000 he paid 700": a payment phrase with a number straight after it is that number's, not the one before
// (only a phrase that can lead: "2150 mile 700 baaki" keeps its "mile")
const notLead = (tokens: Tok[], words: number[] | null) => {
  const next = (words?.at(-1) ?? -2) + 1;
  return words &&
    /^[\d०-९]/.test(tokens[next]?.norm ?? "") &&
    before(tokens, { start: next } as Num, PAID_BEFORE)
    ? null
    : words;
};

/** The role of one amount and the words that said it; the more particular word wins ("charged 800 for that"). */
function roleOf(tokens: Tok[], n: Num, payer: boolean): { role: Role; words: number[] } | null {
  for (const [role, words] of tries(tokens, n, payer)) if (words) return { role, words };
  return null;
}
function tries(tokens: Tok[], n: Num, payer: boolean): [Role, number[] | null][] {
  return [
    ["price", after(tokens, n, PRICE_AFTER)],
    ["advance", after(tokens, n, ADVANCE) ?? before(tokens, n, ADVANCE)],
    ["due", after(tokens, n, DUE_AFTER) ?? before(tokens, n, DUE_BEFORE)],
    [
      "paid",
      notLead(
        tokens,
        after(tokens, n, RECEIVED) ?? (payer ? after(tokens, n, PAID_AFTER) : null),
      ) ?? before(tokens, n, PAID_BEFORE),
    ],
    ["kaam", after(tokens, n, KAAM_AFTER)],
    ["bill", after(tokens, n, BILL_AFTER) ?? before(tokens, n, BILL_BEFORE)],
    // "fan ke 500 lage" is what the fan cost, before "fan ke 500" is its price
    ["spent", after(tokens, n, SPENT_AFTER)],
    ["price", before(tokens, n, PRICE_BEFORE) ?? thingKe(tokens, n)],
  ];
}
/** The words that say what an amount is ("charged", "I will charge him", "ka bill bana"): never work text. */
export function sayingOf(tokens: Tok[], n: Num, payer: boolean): number[] {
  const r = roleOf(tokens, n, payer);
  if (!r) return [];
  // "charged 800 for that": a task's price is said with "charged" too
  return r.role === "price" ? [...r.words, ...(before(tokens, n, BILL_BEFORE) ?? [])] : r.words;
}

/** "fridge ke 800", "टीवी के 3200": a thing, then ke, then its price. */
function thingKe(tokens: Tok[], n: Num): number[] | null {
  const ke = tokens[n.start - 1];
  if (!ke || !["ke", "के", "ka", "का"].includes(ke.norm) || ke.clause !== tokens[n.start]?.clause)
    return null;
  for (let len = 2; len >= 1; len--)
    if (matchAt(tokens, n.start - 1 - len, THINGS) === len) return [n.start - 1];
  return null;
}

/** The words of a price's or a cost's task: its clause before the amount, else the clause before it. */
export function taskOf(tokens: Tok[], n: Num, taken: Set<number>): string {
  // "TV ठीक किया जिसके 300 लगे फ्रिज ठीक किया जिसके 1000 लगे": a clause with several amounts; each task starts after
  // the amount before it
  const from = Math.max(
    -1,
    ...tokens.flatMap((t, i) =>
      i < n.start && /\d/.test(t.norm) && t.clause === tokens[n.start]?.clause ? [i] : [],
    ),
  );
  const words = (clause: number, upto: number) =>
    tokens
      .flatMap((t, i) =>
        t.clause === clause &&
        i < upto &&
        (clause !== tokens[n.start]?.clause || i > from) &&
        !taken.has(i) &&
        !NOISE.has(t.norm) &&
        !/\d/.test(t.norm)
          ? [t.text]
          : [],
      )
      .join(" ");
  const clause = tokens[n.start]?.clause ?? 0;
  return words(clause, n.start) || words(clause - 1, tokens.length);
}

export function readRoles(
  tokens: Tok[],
  nums: Num[],
  taken: Set<number>,
  payer: boolean,
): Roles | null {
  if (nums.length === 0) return null;
  // "pehle 3000 bola tha par 4000 lage": a quote said and then changed is the older readers' to weigh
  const QUOTED = new Set(["bola", "बोला", "bataya", "बताया", "kaha", "कहा"]);
  if (
    tokens.some(
      (t, i) =>
        QUOTED.has(t.norm) && ["tha", "था", "thi", "थी"].includes(tokens[i + 1]?.norm ?? ""),
    )
  )
    return null;
  const got = nums.map((n) => ({ n, ...(roleOf(tokens, n, payer) ?? { role: null, words: [] }) }));
  if (got.some((g) => g.role === null)) return null;
  const of = (r: Role) => got.filter((g) => g.role === r);
  const kaam = of("kaam");
  // "1500 ka kaam" alone is the bill; beside other prices it is one of them
  const prices = [...of("price"), ...(kaam.length > 1 || of("price").length > 0 ? kaam : [])].sort(
    (a, b) => a.n.start - b.n.start,
  );
  const bills = [...of("bill"), ...(prices.length === 0 ? kaam : [])];
  const [paids, dues, advs, spent] = [of("paid"), of("due"), of("advance"), of("spent")];
  // a bare "lage" is a cost only beside an amount said as the bill or as money taken ("clutch ka 12000 laga" is a bill)
  if (spent.length > 0 && spent.length === got.length) return null;
  // the bill said twice ("3200 ka kaam ... 3200 lunga") is one bill
  if (bills.length > 1 && bills.every((g) => g.n.value === bills[0]?.n.value)) bills.length = 1;
  if (bills.length > 1 || paids.length > 1 || dues.length > 1 || advs.length > 1) return null;
  if (paids.length > 0 && advs.length > 0) return null;
  const priceSum = prices.reduce((s, g) => s + g.n.value, 0);
  let bill = bills[0]?.n.value ?? null;
  // prices that do not make the bill said are not told apart from costs here
  if (prices.length > 0) {
    if (bill !== null && bill !== priceSum) return null;
    bill = priceSum;
  }
  const received = paids[0]?.n.value ?? advs[0]?.n.value ?? null;
  const due = dues[0]?.n.value ?? null;
  let paid: number | null = null;
  if (bill === null) {
    if (received === null) return null; // only a due: the older readers' "baaki 1200" note
    if (due !== null) bill = received + due;
    else if (advs.length > 0)
      return null; // an advance alone: the older readers keep it as money received
    else bill = received;
    paid = received;
  } else if (received !== null) {
    if (received > bill || (due !== null && received + due !== bill)) return null;
    paid = received;
  } else if (due !== null) {
    if (due >= bill) return null;
    paid = bill - due;
  }
  const drop = new Set<number>();
  for (const g of got) {
    for (let i = g.n.start; i < g.n.end; i++) drop.add(i);
    for (const i of g.words) drop.add(i);
  }
  return {
    bill,
    billNum: bills[0]?.n ?? null,
    paid,
    items:
      prices.length > 1
        ? prices.map((g) => ({
            description: taskOf(tokens, g.n, new Set([...taken, ...drop])),
            amount: g.n.value,
          }))
        : null,
    priceNums: prices.map((g) => g.n),
    spent: spent.map((g) => {
      const words = [...g.words, g.n.start];
      // "fan mein 500 lage": the "mein" before goes with it
      const m = tokens[g.n.start - 1]?.norm;
      if (
        (m === "mein" || m === "में" || m === "me") &&
        tokens[g.n.start - 1]?.clause === tokens[g.n.start]?.clause
      )
        words.push(g.n.start - 1);
      return { num: g.n, span: { start: Math.min(...words), end: Math.max(...words) + 1 } };
    }),
    paidSaid: paids.length,
    priceByFor: prices.some((g) => g.words.some((i) => tokens[i]?.norm === "for")),
    paidPlain: paids.some((g) =>
      g.words.every((i) => ["paid", "rs", "rupees", "the", "only"].includes(tokens[i]?.norm ?? "")),
    ),
    advanceSaid: advs.length,
    dueSaid: dues.length,
    order: [
      ...(bills[0] ? [bills[0].n] : []),
      ...prices.map((g) => g.n),
      ...[...paids, ...advs, ...dues].map((g) => g.n).sort((a, b) => a.start - b.start),
    ],
    drop,
  };
}

function range(a: number, b: number): number[] {
  return Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
}
