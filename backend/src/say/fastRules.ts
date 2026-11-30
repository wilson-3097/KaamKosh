// Fast rules (design 3 step 5): a sentence that is only one known phrase needs no parsing.

import { devaEnglish } from "./devaEnglish.ts";
import {
  CONNECTORS,
  CORRECTION_START,
  FILLER_WORDS,
  findPhrase,
  HISTORY,
  LEFTOVER_WORDS,
  matchAt,
  NAHI_ALONE,
  OTHER_ONE,
  PAST_WORDS,
  QUESTION_WORDS,
  UNDO,
} from "./lexicon.ts";
import { tokenize } from "./numbers.ts";
import type { Fast } from "./types.ts";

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
