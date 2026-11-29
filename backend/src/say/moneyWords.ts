// Everyday ways of saying the money that the sentence reader does not take as it is, put into the forms it does:
//  - "took 1200 from him", "he gave me 1200", "उनसे 1200 लिए": the job's total, paid. Read as "charged him 1200, poora mil gaya".
//  - "fixed fan for 400, fixed TV for 5000, took 1200 from him": amounts said with "for" beside several tasks, when they
//    do not add up to the total said, are what each cost (an estimate or a price list adds up to its bill).
//  - "जिसके 400 हुए": what it cost, as "जिसके 400 लगे".
import { findNumbers, tokenize } from "./numbers.ts";

const NUM = String.raw`(\d[\d,]*)`;
const RS = String.raw`(?:\s*(?:rs\.?|rupees|rupaye|rupaiye|₹))?`;
const TOOK = new RegExp(
  String.raw`\b(?:i\s+)?(?:took|collected|got|received|take|collect)\s+(?:₹\s*)?${NUM}${RS}\s+(?:from|se)\s+(?:him|her|them|the\s+customer|customer|ji|(?<who>[a-z]+\s+(?:ji|jee|sahab|saab|sir|bhai|madam|mam)))\b`,
  "gi",
);
const GAVE = new RegExp(
  String.raw`\b(?:he|she|they)\s+(?:gave|paid)\s+me\s+(?:₹\s*)?${NUM}${RS}(?:\s+in\s+total)?\b`,
  "gi",
);
const HINGLISH_TOOK = new RegExp(
  String.raw`\b(?:unse|usse|inse|isse)\s+(?:₹\s*)?${NUM}${RS}\s+(?:liye|liya|le\s+liye|le\s+liya)\b`,
  "gi",
);
const HINDI_TOOK = new RegExp(
  String.raw`(?:उनसे|उससे|इनसे)\s+(?:₹\s*)?${NUM}${RS}\s+(?:लिए|लिये|लिया|ले\s+लिए)`,
  "g",
);
const FOR_AMOUNT = new RegExp(String.raw`\bfor\s+(?:₹\s*)?${NUM}\b`, "gi");
const CHARGED = new RegExp(String.raw`\bcharged\s+him\s+${NUM}\b`, "i");
const HUE = /(जिसके|जिसमें|जिसमे|जिसका)\s+(\d[\d,]*)\s+(?:हुए|हुआ|हुई)/g;
const value = (s: string) => Number(s.replace(/,/g, ""));

/** `text` with these ways of saying money put into the forms the reader takes. */
/** "two hundred", "teen sau", "fifteen hundred" as digits, so the forms below see them; digits stay as they are. */
function wordsToDigits(text: string): string {
  const { tokens } = tokenize(text);
  let out = text;
  for (const n of findNumbers(tokens).reverse()) {
    const toks = tokens.slice(n.start, n.end);
    // only a phrase of two words or more ("two hundred", "teen sau"): a lone "do" is a verb as often as it is 2
    if (toks.length < 2 || toks.every((t) => /^[\d,.]+$/.test(t.norm))) continue;
    const a = toks[0] as (typeof toks)[0];
    const b = toks.at(-1) as (typeof toks)[0];
    out = `${out.slice(0, a.start)}${n.value}${out.slice(b.end)}`;
  }
  return out;
}

export function moneyWords(text: string): string {
  let out = wordsToDigits(text)
    .replace(/\b(ji|jee|sahab|bhai)['’]s\b/gi, "$1")
    .replace(TOOK, (...m) => {
      const who = (m.at(-1) as { who?: string }).who;
      return `${who ? `${who} ` : ""}charged him ${m[1]}, poora mil gaya`;
    })
    .replace(GAVE, (_, n) => `charged him ${n}, poora mil gaya`)
    .replace(HINGLISH_TOOK, (_, n) => `charged him ${n}, poora mil gaya`)
    .replace(HINDI_TOOK, (_, n) => `charged him ${n}, poora mil gaya`)
    .replace(HUE, (_, who, n) => `${who} ${n} लगे`);
  const total = CHARGED.exec(out);
  const fors = [...out.matchAll(FOR_AMOUNT)];
  if (total && fors.length >= 2) {
    const billed = value(total[1] as string);
    const sum = fors.reduce((s, m) => s + value(m[1] as string), 0);
    // prices that add up to the bill are the bill's items; amounts that do not are what the tasks cost
    if (sum !== billed) out = out.replace(FOR_AMOUNT, (_, n) => `costed me ${n}`);
    // and the bill said again after them is only what they add up to: the items are the bill
    else out = out.replace(CHARGED, "");
  }
  return out;
}
