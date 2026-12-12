// Fast rules (design 3 step 5): a sentence that is only one known phrase needs no parsing.

import { devaEnglish } from "./devaEnglish.ts";
import {
  COMMAND_WORDS,
  CONNECTORS,
  CORRECTION_START,
  FILLER_WORDS,
  findPhrase,
  HISTORY,
  HONORIFICS,
  LEFTOVER_WORDS,
  matchAt,
  NAHI_ALONE,
  OPENERS,
  OTHER_ONE,
  PAST_WORDS,
  QUESTION_WORDS,
  UNDO,
} from "./lexicon.ts";
import { moneyWords } from "./moneyWords.ts";
import { type Tok, tokenize } from "./numbers.ts";
import type { Fast } from "./types.ts";
import { undoCommand } from "./undoWords.ts";

// A history question "names nothing" when it is made only of these words
const NAMES_NOTHING = [
  HISTORY,
  PAST_WORDS,
  QUESTION_WORDS,
  CONNECTORS,
  LEFTOVER_WORDS,
  FILLER_WORDS,
];

// "bring the last deleted job back", "restore it", "job wapas lao": asking for what was just removed or changed back
const BRING_BACK =
  /^(?:please\s+|plz\s+)?(?:(?:bring|get)\s+(?:(?:it|that|the|my|last|deleted|removed|job)\s+){0,5}back|(?:bring|get)\s+back(?:\s+(?:the|my|last|deleted|removed|job|it|that)){0,5}|restore(?:\s+(?:the|my|last|deleted|removed|job|it|that)){0,5}|undo(?:\s+(?:the|my|last|delete|deletion|it|that|this)){0,4})(?:\s+please)?$|^(?:(?:job|jab|जॉब)\s+)?(?:wapas|vapas|waapas|वापस)\s+(?:lao|laao|le\s+aao|laiye|la\s+do|लाओ|लाइए|ले\s+आओ|ला\s+दो)$/iu;

const words = (s: string) => new Set(tokenize(s).tokens.map((t) => t.norm));
const LAST = words(
  "aakhri aakhiri akhri akhiri last latest pichhla pichla pichhli pichli abhi आखिरी आखरी पिछला पिछली अभी",
);
const UPDATE = words("update updates अपडेट");
const ENTRY = words("entry एंट्री");
const ONE = words("wala wali wale one वाला वाली वाले");
const JOB = words("job jab जॉब");
const ORDER = words("hatao hataiye nikalo हटाओ हटाइए निकालो");
const STEM = words("hata nikal हटा निकाल");
const ENGLISH = words("delete remove cancel");
const GIVE = words("do de dena dijiye दो दे देना दीजिए");
// "hata ke lagaya", "delete kar diya": told, not asked
const TOLD = words(
  "ke karke kiya kiye diya di diye liya raha rahe rahi chuka gaya hua के कर करके किया किये किए दिया दी दिये दिए लिया रहा रहे रही चुका गया हुआ",
);
const NOT = words("mat not dont don never na मत न");
const AND = words("aur and और");
const NO_CONTENT = new Set([
  ...LAST,
  ...UPDATE,
  ...ENTRY,
  ...ONE,
  ...JOB,
  ...words("woh wo vo us uska uski this that the my mera meri please plz वह वो उस मेरा मेरी"),
  ...[CONNECTORS, LEFTOVER_WORDS, CORRECTION_START, OPENERS, HONORIFICS, COMMAND_WORDS].flatMap(
    (list) => list.flat(),
  ),
]);

/** How many tokens the order to remove takes at i ("hata do", "हटा", "delete karo"), or 0 when none starts there. */
function removeOrder(t: Tok[], i: number): number {
  const [w, next = "", third = ""] = [t[i]?.norm ?? "", t[i + 1]?.norm, t[i + 2]?.norm];
  const kar = next === "kar" || next === "कर";
  if (ORDER.has(w)) return 1;
  if (STEM.has(w)) {
    if (GIVE.has(next)) return 2;
    // the speech engine drops the "do" ("आख़िरी वाला हटा तो ..."); "nikal" alone is too many other things
    return w === "nikal" || w === "निकाल" || kar || TOLD.has(next) ? 0 : 1;
  }
  if (!ENGLISH.has(w) || TOLD.has(next)) return 0;
  return kar && TOLD.has(third) ? 0 : 1;
}

/** Is the token at h the thing removed: "update", or "entry" and "wala" when "last" points at them. */
function isUpdate(t: Tok[], h: number): boolean {
  const [w, before = "", two = ""] = [t[h]?.norm ?? "", t[h - 1]?.norm, t[h - 2]?.norm];
  if (UPDATE.has(w)) return true;
  if (ENTRY.has(w)) return LAST.has(before) || (ONE.has(before) && LAST.has(two));
  return ONE.has(w) && LAST.has(before);
}

/** "aakhri wala hata do", "seat ka update hata do", "remove the last update": an order to remove an update, with the
 * words that say which. Never a job ("job hata do"), a bare "hata do" (undo), or work that was done ("hata ke lagaya"). */
function removeUpdate(t: Tok[]): string[] | null {
  // a sentence with a number in it carries more than the order: the parser reads it. "job 140" is the job's name.
  if (t.some((x, i) => /^\d/.test(x.norm) && !JOB.has(t[i - 1]?.norm ?? ""))) return null;
  if (findPhrase(t, QUESTION_WORDS)) return null;
  for (let i = 0; i < t.length; i++) {
    const n = removeOrder(t, i);
    if (n === 0) continue;
    const clause = t[i]?.clause;
    const same = (k: number) => t[k]?.clause === clause;
    if ([i - 1, i - 2, i + n].some((k) => same(k) && NOT.has(t[k]?.norm ?? ""))) continue;
    // "... update [ko] hata do", or the English order first: "remove the last update"
    let h = i - 1;
    if (t[h]?.norm === "ko" || t[h]?.norm === "को") h--;
    if (!same(h) || !isUpdate(t, h)) {
      if (!ENGLISH.has(t[i]?.norm ?? "") || same(i - 1)) continue;
      h = t.findLastIndex((x, k) => same(k) && x.norm !== "please");
      if (h <= i || !isUpdate(t, h) || t.slice(i + n, h).some((x) => AND.has(x.norm))) continue;
    }
    const said: string[] = [];
    for (let k = h - 1; k >= 0 && same(k) && !AND.has(t[k]?.norm ?? ""); k--) {
      const w = t[k]?.norm ?? "";
      if (k >= i && k < i + n) continue;
      if (w.length > 1 && !NO_CONTENT.has(w) && !/^\d/.test(w)) said.unshift(w);
    }
    return said.slice(-5);
  }
  return null;
}

export function fastRule(text: string): Fast {
  const plain = devaEnglish(text)
    .trim()
    .replace(/[.!?।,]+$/u, "");
  if (BRING_BACK.test(plain)) return { kind: "undo" };
  const t = tokenize(plain).tokens;
  if (t.length === 0) return null;
  if (matchAt(t, 0, UNDO) === t.length) return { kind: "undo" };
  if (matchAt(t, 0, NAHI_ALONE) === t.length) return { kind: "undo_if_recent" };
  const skip = matchAt(t, 0, CORRECTION_START);
  if (skip > 0 && matchAt(t, skip, OTHER_ONE) === t.length - skip) return { kind: "other_one" };
  // the route reads the words as said and the pipeline reads them normalised: both must answer the same
  const remove = removeUpdate(tokenize(moneyWords(plain)).tokens);
  if (remove) return { kind: "remove_update", words: remove };
  // "undo", "wapas le lo", "ruko", "galti ho gayi, undo kar do", and the slips the speech engine makes of them
  const command = undoCommand(t);
  if (command) return { kind: command };
  // the cue is the same as the parser's history row, so "kya hua?" alone is not history
  const cue =
    findPhrase(t, HISTORY) ?? (findPhrase(t, PAST_WORDS) && findPhrase(t, QUESTION_WORDS));
  if (!cue) return null;
  for (let i = 0; i < t.length; ) {
    const n = Math.max(...NAMES_NOTHING.map((list) => matchAt(t, i, list)));
    if (n === 0) return null;
    i += n;
  }
  return { kind: "history_unnamed" };
}
