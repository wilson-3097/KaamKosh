// Which update a sentence is about, by its words: "seats ka update hata do", and a cost said again for the same part.
import { devaEnglish } from "./devaEnglish.ts";
import {
  CONNECTORS,
  CURRENCY,
  ESTIMATE_WORDS,
  HONORIFICS,
  LEFTOVER_WORDS,
  matchAt,
  NEED_WORDS,
  OPENERS,
  PAYMENT_CONTEXT,
  phrases,
} from "./lexicon.ts";
import { moneyWords } from "./moneyWords.ts";
import { findNumbers, tokenize } from "./numbers.ts";

const read = (text: string) => tokenize(moneyWords(devaEnglish(text))).tokens;
/** "seats" and "seat" are one word. */
export const stem = (norm: string): string =>
  /^[a-z]{4,}s$/.test(norm) ? norm.slice(0, -1) : norm;
export const stems = (text: string): Set<string> => new Set(read(text).map((t) => stem(t.norm)));

// "seat ka bhi", "ek aur seat": one more thing, never the same one said again
const ANOTHER = phrases(
  "bhi, also, another, one more, ek aur, 1 aur, doosra, dusra, doosri, dusri",
  "भी, एक और, 1 और, दूसरा, दूसरी",
);
const MORE = phrases("aur, extra, more, zyada, jyada", "और, ज्यादा, ज़्यादा");
// words of a cost sentence that name no part
const SAYS_NOTHING = [
  MORE,
  CONNECTORS,
  ESTIMATE_WORDS,
  PAYMENT_CONTEXT,
  CURRENCY,
  LEFTOVER_WORDS,
  HONORIFICS,
  OPENERS,
  phrases("hoga, hogi, honge, cost, price, daam, ka, ke, ki", "होगा, होगी, होंगे, दाम"),
];

/**
 * A cost said again: the one waiting request that has every word of the sentence, and whether the amount is on top
 * of it ("aur 1000") or in its place. Null when no word says which, when two requests fit, or for one more thing.
 */
export function costAgain(
  sentence: string,
  amount: number,
  pending: { id: number; text: string }[],
): { id: number; adds: boolean } | null {
  const t = read(sentence);
  if (t.some((_, i) => matchAt(t, i, ANOTHER) > 0)) return null;
  const nums = findNumbers(t);
  const said = new Set<string>();
  for (let i = 0; i < t.length; ) {
    const num = nums.find((n) => n.start === i);
    const skip = num ? num.end - i : Math.max(...SAYS_NOTHING.map((list) => matchAt(t, i, list)));
    const w = t[i]?.norm ?? "";
    if (skip === 0 && w.length > 1) said.add(stem(w));
    i += Math.max(skip, 1);
  }
  if (said.size === 0) return null;
  const fits = pending.filter((p) => {
    const has = stems(p.text);
    return [...said].every((w) => has.has(w));
  });
  const only = fits[0];
  if (fits.length !== 1 || !only) return null;
  // "aur 1000 lagenge", "1000 [rupaye] aur lagenge": on top of what was asked
  const at = nums.find((n) => n.value === amount) ?? nums.at(-1);
  let after = at ? at.end : 0;
  after += matchAt(t, after, CURRENCY);
  const tail = after + matchAt(t, after, MORE);
  const adds =
    at !== undefined &&
    (matchAt(t, at.start - 1, MORE) > 0 ||
      (tail > after && (tail === t.length || matchAt(t, tail, NEED_WORDS) > 0)));
  return { id: only.id, adds };
}
