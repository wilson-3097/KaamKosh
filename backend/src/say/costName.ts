// The name of the one part a spoken cost was for, read from the sentence that carried it: "MCB 32A 400 ka" is
// "MCB 32A", "bulb ka kharcha 150" is "bulb". A bare "parts 700" names nothing and gives "". Only for showing the
// cost as a line on the job page; no money is read here.
const DROP = new Set(
  "padi pada pade pari para पड़ी पड़ा पड़े parts part saamaan saman samaan kharcha kharch cost ka ki ke ko mein me rupaye rupees rupay rs lage laga lagaya lagayi aaya aya aaye liya liye the tha hai for of पार्ट्स पार्ट सामान खर्चा खर्च का की के को में रुपये रुपए लगे लगा लगाया आया आए लिया लिए था है".split(
    " ",
  ),
);

export function costName(sentence: string, amount: number): string {
  const digits = String(amount);
  const clause = sentence
    .replace(/(\d),(?=\d{2,3}(?!\d))/g, "$1") // 1,900 is one number, not two clauses
    .split(/[,.;।]|\s+(?:aur|and|और)\s+/u)
    .find((c) => c.replace(/[,₹]/g, "").split(/\s+/u).includes(digits));
  if (!clause) return "";
  const words = clause
    .replace(/[₹]/g, " ")
    .split(/\s+/u)
    .filter((w) => w && w.replace(/,/g, "") !== digits && !DROP.has(w.toLowerCase()));
  // A whole job sentence left over ("Oberoi ji ke yahan pankha badla") is not a part name.
  return words.length >= 1 && words.length <= 4 ? words.join(" ") : "";
}

// "MCB 150 ki padi", "MCB ₹150 की पड़ी": what one thing cost the speaker, said with "padna". The amount, when the
// sentence says it exactly once; else null.
const PADI =
  /₹?\s*(\d[\d,]*)\s*(?:rs|rupaye|rupees|रुपये|रुपए)?\s*(?:ki\s+pa[dr]i|ka\s+pa[dr]a|ke\s+pa[dr]e|की\s+पड़ी|का\s+पड़ा|के\s+पड़े)(?![\p{L}\p{M}])/giu;
export function padiCost(sentence: string): number | null {
  const hits = [...sentence.matchAll(PADI)];
  if (hits.length !== 1) return null;
  const n = Number((hits[0]?.[1] ?? "").replace(/,/g, ""));
  return Number.isInteger(n) && n > 0 ? n : null;
}
