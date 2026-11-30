import assert from "node:assert/strict";
import { test } from "node:test";
import { findNumbers, NUMBER_WORDS, tokenize } from "./numbers.ts";
import { INDIC_AMBIGUOUS } from "./numbersIndic.ts";
import { MR_NUMBERS } from "./numbersMr.ts";
import { TE_NUMBERS } from "./numbersTe.ts";

const values = (text: string) => findNumbers(tokenize(text).tokens).map((n) => n.value);

test("digits, Devanagari digits, thousands comma, currency marks", () => {
  const cases: [string, number][] = [
    ["450", 450],
    ["४५०", 450],
    ["1,500", 1500],
    ["१,५००", 1500],
    ["1,500,000", 1500000],
    ["₹1,500", 1500],
    ["₹ 1500", 1500],
    ["Rs 1500", 1500],
    ["Rs.1500", 1500],
    ["Rs. 1500", 1500],
    ["rs1500", 1500],
    ["1500/-", 1500],
  ];
  for (const [text, want] of cases) assert.deepEqual(values(text), [want], text);
});

test("currency marks are dropped from the tokens and set hasCurrencyMark", () => {
  for (const text of ["₹1,500", "Rs 1500", "Rs.1500", "1500/-", "₹ 1500 /-"]) {
    const { tokens } = tokenize(text);
    assert.equal(tokens.length, 1, text);
    const [n] = findNumbers(tokens);
    assert.equal(n?.hasCurrencyMark, true, text);
  }
  const [plain] = findNumbers(tokenize("1500 rupaye").tokens);
  assert.equal(plain?.hasCurrencyMark, false);
  const [rsAfter] = findNumbers(tokenize("1500 Rs").tokens);
  assert.equal(rsAfter?.hasCurrencyMark, false, "a trailing Rs stays a word (a money word)");
});

test("number words and sau / hazaar", () => {
  const cases: [string, number][] = [
    ["pandrah sau", 1500],
    ["पंद्रह सौ", 1500],
    ["पन्द्रह सौ", 1500],
    ["15 sau", 1500],
    ["barah sau", 1200],
    ["do hazaar paanch sau", 2500],
    ["ek sau pachas", 150],
    ["do sau", 200],
    ["ek hazaar", 1000],
    ["hazaar", 1000],
    ["sau", 100],
    ["teen hazaar", 3000],
    ["सौ", 100],
    ["हज़ार", 1000],
    ["हजार", 1000],
  ];
  for (const [text, want] of cases) assert.deepEqual(values(text), [want], text);
});

test("saadhe, sava, paune, dedh, dhai", () => {
  const cases: [string, number][] = [
    ["saadhe char sau", 450],
    ["साढ़े चार सौ", 450],
    ["sadhe char sau", 450],
    ["sava sau", 125],
    ["paune do sau", 175],
    ["dedh sau", 150],
    ["dhai hazaar", 2500],
    ["dedh hazaar", 1500],
    ["saadhe teen sau", 350],
    ["paune sau", 75],
    ["सवा सौ", 125],
    ["डेढ़ सौ", 150],
    ["ढाई हज़ार", 2500],
  ];
  for (const [text, want] of cases) assert.deepEqual(values(text), [want], text);
});

test("a result that is not a whole number is not returned, and does not leak its words", () => {
  assert.deepEqual(values("dedh"), []);
  assert.deepEqual(values("saadhe teen"), []);
  assert.deepEqual(values("dhai"), []);
  assert.deepEqual(values("saadhe"), []);
  assert.deepEqual(values("0"), []);
  assert.deepEqual(values("00"), []);
});

test("letters mixed with digits are not a number", () => {
  assert.deepEqual(values("i20"), []);
  assert.deepEqual(values("Pulsar 150"), [150]);
  assert.deepEqual(values("MCB32"), []);
});

test("clauses split at comma, full stop, question mark and danda; hyphens split words only", () => {
  const { tokens, clauseOf } = tokenize("500 liye, 200 baaki");
  const nums = findNumbers(tokens);
  assert.deepEqual(
    nums.map((n) => n.value),
    [500, 200],
  );
  assert.deepEqual(
    nums.map((n) => clauseOf[n.start]),
    [0, 1],
  );
  assert.deepEqual(tokenize("a, b. c? d।e").clauseOf, [0, 1, 2, 3, 4]);
  assert.deepEqual(tokenize("बार-बार trip").clauseOf, [0, 0, 0]);
  assert.deepEqual(tokenize("a,, b").clauseOf, [0, 1], "an empty clause takes no number");
});

test("a number never runs across a clause break", () => {
  assert.deepEqual(values("do sau, paanch"), [200, 5]);
  assert.deepEqual(values("do paanch"), [2, 5]);
});

test("a comma between a digit and exactly three digits is a thousands mark, otherwise a separator", () => {
  assert.deepEqual(values("1,50"), [1, 50]);
  assert.deepEqual(values("12,3456"), [12, 3456]);
  assert.deepEqual(values("1,5000"), [1, 5000]);
  assert.deepEqual(values("tyre 2,500 ka"), [2500]);
});

test("a number word that is an ordinary word is not a number", () => {
  assert.deepEqual(values("Sharma ji ke saath"), []);
  assert.deepEqual(values("साठ रुपये"), [60]);
  assert.deepEqual(values("saath rupaye"), [60]);
});

// A real model run on 28 Nov: "Sharma ji ki Swift ka kaam ho gaya, saath hi sab OK kar do" was saved as "₹60 charged",
// because "saath" (with) is also sixty. Only "ke saath" was guarded.
test("'saath' is 60 only where a number can stand: with a currency mark, before a unit, or after one", () => {
  for (const text of [
    "kaam ho gaya, saath hi gaadi de di",
    "saath hi sab OK kar do",
    "iske saath filter bhi badla",
    "oil ke saath filter bhi badla",
    "sath mein ek filter bhi",
  ])
    assert.equal(
      values(text).filter((v) => v >= 10).length,
      0,
      `${text}: ${values(text).join(", ")}`,
    );
  assert.deepEqual(values("saath rupaye"), [60]);
  assert.deepEqual(values("saath rs"), [60]);
  assert.deepEqual(values("₹ saath"), [60]);
  assert.deepEqual(values("saath hazaar"), [60000]);
  assert.deepEqual(values("ek sau saath"), [160]);
  assert.deepEqual(values("साठ रुपये"), [60]);
});

test("tokens keep the speaker's text, with offsets; norm is folded", () => {
  const text = "Hata, ४५० हूँ ज़रूर";
  const { tokens } = tokenize(text);
  assert.deepEqual(
    tokens.map((t) => t.text),
    ["Hata", "४५०", "हूँ", "ज़रूर"],
  );
  assert.deepEqual(
    tokens.map((t) => t.norm),
    ["hata", "450", "हूं", "जरूर"],
  );
  for (const t of tokens) assert.equal(text.slice(t.start, t.end), t.text);
});

test("empty input gives no tokens, no numbers and no throw", () => {
  for (const text of ["", "   ", "…", "???", ",.;"]) {
    const { tokens, clauseOf } = tokenize(text);
    assert.equal(tokens.length, 0, JSON.stringify(text));
    assert.equal(clauseOf.length, 0);
    assert.deepEqual(findNumbers(tokens), []);
  }
});

test("NUMBER_WORDS: 1 to 99, each in both scripts, keys already normalised", () => {
  const latin = new Map<number, number>();
  const deva = new Map<number, number>();
  for (const [key, value] of NUMBER_WORDS) {
    assert.equal(tokenize(key).tokens.length, 1, `${key} is one token`);
    assert.equal(tokenize(key).tokens[0]?.norm, key, `${key} is normalised`);
    // Kannada, Bengali and Tamil words (and their hundreds) sit beside the Hindi ones; their own test is in parser.test.ts
    if (/[\p{Script=Bengali}\p{Script=Kannada}\p{Script=Tamil}]/u.test(key)) continue;
    // Marathi hundreds said as one word ("पाचशे") are above 99; their test is marathi.test.ts
    if (value > 99) continue;
    assert.ok(Number.isInteger(value) && value >= 1 && value <= 99, key);
    const script = /\p{Script=Devanagari}/u.test(key) ? deva : latin;
    script.set(value, (script.get(value) ?? 0) + 1);
  }
  for (let v = 1; v <= 99; v++) {
    assert.ok((latin.get(v) ?? 0) >= 1, `no Latin key for ${v}`);
    assert.ok((deva.get(v) ?? 0) >= 1, `no Devanagari key for ${v}`);
  }
});

test("NUMBER_WORDS: spot checks from the Hindi table", () => {
  const want: [string, number][] = [
    ["ek", 1],
    ["paanch", 5],
    ["पांच", 5],
    ["das", 10],
    ["pandrah", 15],
    ["bees", 20],
    ["pachchis", 25],
    ["tees", 30],
    ["chalis", 40],
    ["pachas", 50],
    ["साठ", 60],
    ["sattar", 70],
    ["assi", 80],
    ["nabbe", 90],
    ["निन्यानवे", 99],
  ];
  for (const [key, value] of want) assert.equal(NUMBER_WORDS.get(key), value, key);
});

test("every key of NUMBER_WORDS parses to its own value", () => {
  // "saath" is also "with": it is a number beside a rupee word, a unit or a currency mark (tested below)
  // and "ஒரு" is "a" in Tamil, one beside a unit or a rupee word (numbersIndic.ts)
  const ambiguous = new Set([
    "saath",
    "sath",
    ...INDIC_AMBIGUOUS.split(" "),
    ...MR_NUMBERS.ambiguous.split(" "),
    ...TE_NUMBERS.ambiguous.split(" "),
  ]);
  for (const [key, value] of NUMBER_WORDS)
    assert.deepEqual(values(ambiguous.has(key) ? `${key} rupaye` : key), [value], key);
});

// R1 #4, #9 and R5 B1 (28 Nov review): the ways a shopkeeper really says an amount that were read as another amount.
test("Indian grouping: 1,25,000 is 125000, not 25000", () => {
  assert.deepEqual(values("1,25,000"), [125000]);
  assert.deepEqual(values("12,34,567"), [1234567]);
  assert.deepEqual(values("1,00,000"), [100000]);
  assert.deepEqual(values("१,२५,०००"), [125000]);
  assert.deepEqual(values("tyre 25,000 ka"), [25000]);
  // still a separator, as before
  assert.deepEqual(values("1,25"), [1, 25]);
});

test("a decimal with a unit: 1.5 hazaar is 1500, 2.5 lakh is 250000; a decimal alone is no amount", () => {
  assert.deepEqual(values("1.5 hazaar"), [1500]);
  assert.deepEqual(values("2.5 hazaar"), [2500]);
  assert.deepEqual(values("1.5 lakh"), [150000]);
  assert.deepEqual(values("१.५ हजार"), [1500]);
  assert.deepEqual(values("1.5 kg"), [], "1 and 5 are not amounts");
  assert.deepEqual(values("1.5"), []);
  assert.deepEqual(values("Rs. 450"), [450]);
  assert.deepEqual(values("450. 200 baaki"), [450, 200]);
});

test("lakh, and the parts joined by aur", () => {
  const cases: [string, number[]][] = [
    ["ek lakh", [100000]],
    ["1 lakh", [100000]],
    ["do lakh pachaas hazaar", [250000]],
    ["dedh lakh", [150000]],
    ["ढाई लाख", [250000]],
    ["teen sau aur pachaas", [350]],
    ["do hazaar aur paanch sau", [2500]],
    ["एक सौ और पचास", [150]],
    ["do sau aur teen sau", [200, 300]],
    ["paanch aur das", [5, 10]],
  ];
  for (const [text, want] of cases) assert.deepEqual(values(text), want, text);
});

test("1500rs, 2k and 1.5k are amounts, with the currency mark where rs says it", () => {
  assert.deepEqual(values("1500rs"), [1500]);
  assert.deepEqual(values("2k"), [2000]);
  assert.deepEqual(values("1.5k"), [1500]);
  assert.deepEqual(values("₹2k"), [2000]);
  assert.deepEqual(values("500rupaye"), [500]);
  const [rs] = findNumbers(tokenize("1500rs").tokens);
  assert.equal(rs?.hasCurrencyMark, true);
  // units and model names stay words
  assert.deepEqual(values("5km"), []);
  assert.deepEqual(values("150cc"), []);
  assert.deepEqual(values("Pulsar 150"), [150]);
});

test("pandra, dhaai, unees, unis, sawa: the spellings that were read as 100", () => {
  const cases: [string, number][] = [
    ["pandra sau", 1500],
    ["dhaai sau", 250],
    ["dhaai hazaar", 2500],
    ["unees sau", 1900],
    ["unis sau", 1900],
    ["sawa do hazaar", 2250],
    ["sawa sau", 125],
    ["pandra", 15],
  ];
  for (const [text, want] of cases) assert.deepEqual(values(text), [want], text);
});
