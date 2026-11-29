// Names (design 5.5): Devanagari to Latin, the strict and the loose compare.

const VIRAMA = "्";

/** NFC; drop the nukta (and joiners); chandrabindu to anusvara; danda and punctuation to a space. */
export function normDeva(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[़‌‍]/g, "")
    .replace(/ँ/g, "ं")
    .normalize("NFC")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INDEPENDENT: Record<string, string> = {
  अ: "a",
  आ: "a",
  इ: "i",
  ई: "i",
  उ: "u",
  ऊ: "u",
  ऋ: "ri",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
  ऑ: "o",
};
const SIGN: Record<string, string> = {
  "ा": "a",
  "ि": "i",
  "ी": "i",
  "ु": "u",
  "ू": "u",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ॉ": "o",
  "ॅ": "e",
};
const MODIFIER: Record<string, string> = { "ं": "n", "ः": "h" };
const CONSONANT: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "n",
  च: "ch",
  छ: "chh",
  ज: "j",
  झ: "jh",
  ञ: "n",
  ट: "t",
  ठ: "th",
  ड: "d",
  ढ: "dh",
  ण: "n",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "sh",
  ष: "sh",
  स: "s",
  ह: "h",
};

/** Devanagari to Latin by a fixed table, lowercased. Approximate by design (no schwa deletion inside a word). */
export function toLatin(s: string): string {
  const chars = [...normDeva(s).toLowerCase()];
  let out = "";
  for (const [i, ch] of chars.entries()) {
    const consonant = CONSONANT[ch];
    if (consonant === undefined) {
      out += INDEPENDENT[ch] ?? SIGN[ch] ?? MODIFIER[ch] ?? (ch === VIRAMA ? "" : ch);
      continue;
    }
    out += consonant;
    // the inherent "a", unless a vowel sign or a virama follows, or the word ends
    const next = chars[i + 1] ?? "";
    if (next in CONSONANT || next in INDEPENDENT || next in MODIFIER) out += "a";
  }
  return out;
}

const HONORIFICS = new Set(["ji", "sahab", "bhai"]);

/** toLatin, then w to v, ph to f, without the words ji, sahab and bhai, without spaces. */
export function nameKey(s: string): string {
  return toLatin(s)
    .split(" ")
    .filter((w) => !HONORIFICS.has(w))
    .join("")
    .replace(/w/g, "v")
    .replace(/ph/g, "f");
}

/** True when the two keys are equal, or the spoken forms are equal (5.5, "strict"). Empty never matches. */
export function sameStrict(
  said: string,
  stored: { name: string; spoken: string | null; aliases?: readonly string[] },
): boolean {
  const key = nameKey(said);
  if (key !== "" && key === nameKey(stored.name)) return true;
  // A spelling the speech service gave for this name, which the shop fixed once (Phase 5).
  if (key !== "" && stored.aliases?.some((a) => nameKey(a) === key)) return true;
  const spoken = stored.spoken === null ? "" : normDeva(stored.spoken);
  return spoken !== "" && normDeva(said) === spoken;
}

function oneOff(x: string, y: string): boolean {
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  // skip one letter in the longer one (both, when they are as long)
  return (
    x.slice(i + (x.length >= y.length ? 1 : 0)) === y.slice(i + (y.length >= x.length ? 1 : 0))
  );
}

const noVowels = (s: string) => nameKey(s).replace(/[aeiou]/g, "");

/** Vowels dropped; one letter off allowed when both keys have four letters or more (5.5, "loose"). */
export function sameLoose(a: string, b: string): boolean {
  const x = noVowels(a);
  const y = noVowels(b);
  if (x === "" || y === "") return false;
  // a skeleton of one consonant fits too much ("aur" and "Rao" both reduce to "r"): the first letters must agree
  if (x === y && x.length < 2 && nameKey(a).charAt(0) !== nameKey(b).charAt(0)) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && oneOff(x, y));
}

/**
 * Phase 5: may "heard" be remembered as a spelling of "meant"? Only when they sound alike and are not the same name,
 * both have four letters or more, and neither has a digit. "Sharma" to "Gupta" is a different person, never a spelling.
 */
export function aliasWorthKeeping(heard: string, meant: string): boolean {
  const h = nameKey(heard);
  const m = nameKey(meant);
  if (h.length < 4 || m.length < 4 || h === m) return false;
  if (/\d/.test(heard) || /\d/.test(meant)) return false;
  return sameLoose(heard, meant);
}
