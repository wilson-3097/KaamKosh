// Names (design 5.5): Devanagari to Latin, the strict and the loose compare.

const VIRAMA = "्";

/** A pure function of a string, remembered: the readers compare every window of a sentence with every name. */
function remembered(f: (s: string) => string): (s: string) => string {
  const seen = new Map<string, string>();
  return (s) => {
    let v = seen.get(s);
    if (v === undefined) {
      if (seen.size > 50_000) seen.clear();
      v = f(s);
      seen.set(s, v);
    }
    return v;
  };
}

/** NFC; drop the nukta (and joiners); chandrabindu to anusvara; danda and punctuation to a space. */
export const normDeva = remembered((s: string): string =>
  s
    .normalize("NFD")
    .replace(/[़‌‍]/g, "")
    .replace(/ँ/g, "ं")
    .normalize("NFC")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim(),
);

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
  ऎ: "e",
  ऒ: "o",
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
  "ॆ": "e",
  "ॊ": "o",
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

// ---------------------------------------------------------------- Kannada, Bengali and Tamil (a speaker's own script)
// The Indian scripts share one layout: a letter sits at the same offset from the start of its block in every script,
// so each is read through the Devanagari tables by shifting its code points. A few letters have no twin and name the
// Devanagari letter that sounds like them. This is a guess at the sound, never a spelling: names are matched on it
// (sameStrict, below) and stored in Latin letters, and a native script is never stored in name_spoken.

export type Indic = "kn" | "bn" | "ta";
const BLOCK_START: [Indic, number][] = [
  ["bn", 0x980],
  ["ta", 0xb80],
  ["kn", 0xc80],
];
const SAME_SOUND: Record<string, string> = {
  "\u0ba9": "न", // Tamil na (alveolar)
  "\u0bb1": "र", // Tamil ra (trill)
  "\u0bb3": "ल", // Tamil la (retroflex)
  "\u0bb4": "ल", // Tamil zha
  "\u0cb1": "र", // Kannada ra (trill)
  "\u0cb3": "ल", // Kannada la (retroflex)
  "\u09ce": "त्", // Bengali khanda ta
  "\u09f0": "र", // Assamese ra
};
const INDIC_RE: Record<Indic, RegExp> = {
  kn: /\p{Script=Kannada}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
};
/** The Indian script other than Devanagari a text is written in, or null (Latin, Devanagari and mixed text with none). */
export function indicScript(s: string): Indic | null {
  for (const k of ["kn", "bn", "ta"] as const) if (INDIC_RE[k].test(s)) return k;
  return null;
}
/** Any Indian script: a name in it is a transliteration, stored in Latin letters. */
export const isIndic = (s: string): boolean =>
  /[\p{Script=Devanagari}\p{Script=Kannada}\p{Script=Bengali}\p{Script=Tamil}]/u.test(s);

function devaOf(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    const block = BLOCK_START.find(([, start]) => c >= start && c < start + 0x80);
    out +=
      block === undefined ? ch : (SAME_SOUND[ch] ?? String.fromCodePoint(c - block[1] + 0x900));
  }
  return out;
}

/** Devanagari to Latin by a fixed table, lowercased. Approximate by design (no schwa deletion inside a word). */
export function toLatin(s: string): string {
  const chars = [...normDeva(devaOf(s)).toLowerCase()];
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
// Said after a name ("Suresh Babu", "Ravi anna", "Meena akka"): dropped from the end of a name that has another word.
const TRAILING = new Set([
  "babu",
  "saab",
  "saheb",
  "sahib",
  "anna",
  "akka",
  "amma",
  "da",
  "di",
  "mama",
  "bhaiya",
  "didi",
]);
const withoutTrailing = (words: string[]): string[] => {
  const out = [...words];
  while (out.length > 1 && TRAILING.has(out[out.length - 1] ?? "")) out.pop();
  return out;
};
// What a speaker of Kannada, Bengali or Tamil puts after or before a name, spoken as its own word (in script, Latin
// after toLatin). Dropped only from a word written in that script, so a customer named Anna in Latin letters is safe.
const SCRIPT_HONORIFICS = new Set([
  "ji",
  "jee",
  "avaru",
  "avara",
  "avarige",
  "ravaru",
  "ravara",
  "babu",
  "babur",
  "da",
  "dada",
  "kaku",
  "kakur",
  "sar",
  "sir",
  "syar",
  "saar",
  "aya",
  "ayya",
  "aiya",
  "anna",
  "annan",
  "gauda",
  "gaudru",
  "saheb",
  "sahab",
  "bhai",
  "madam",
  "avar",
  "ravar",
  "sab",
  "saab",
  "sahib",
  "sahip",
  "chahip",
  "chahib",
  "chaheb",
  "sahebr",
]);
// A case ending glued to the last word of a name ("শর্মা জির", "ಶರ್ಮಾಗೆ", "ஷர்மாவின்"), longest first.
const ENDINGS: Record<Indic, string[]> = {
  kn: [
    "ಅವರಿಗೆ",
    "ಅವರಲ್ಲಿ",
    "ಅವರಿಂದ",
    "ರವರಿಗೆ",
    "ಅವರ",
    "ಅವರು",
    "ರವರ",
    "ಯವರ",
    "ರಿಗೆ",
    "ನಿಗೆ",
    "ಅಲ್ಲಿ",
    "ದಲ್ಲಿ",
    "ಇಂದ",
    "ಯನ್ನು",
    "ವನ್ನು",
    "ರನ್ನು",
    "ನನ್ನು",
    "ಅನ್ನು",
    "ಗೆ",
    "ನ",
    "ಯ",
    "ರ",
    "ಗಳು",
    "ಗಳ",
  ],
  bn: ["য়ের", "েরকে", "ের", "এর", "দের", "কেই", "কে", "তে", "র", "ে"],
  ta: [
    "யின்",
    "ாவுக்கு",
    "வுக்கு",
    "ுக்கு",
    "க்கு",
    "ாவின்",
    "வின்",
    "ின்",
    "உடைய",
    "இன்",
    "ோட",
    "ிடம்",
    "இடம்",
    "ில்",
    "ஆல்",
    "ை",
    "ஐ",
  ],
};

/** A word in Kannada, Bengali or Tamil with its case ending taken off, or null when it has none to take off. */
function withoutEnding(word: string): string | null {
  const sc = indicScript(word);
  if (sc === null) return null;
  for (const e of ENDINGS[sc])
    if (word.length > e.length + 1 && word.endsWith(e)) return word.slice(0, -e.length);
  return null;
}

/** The ways a said name may be written once an ending is off its last word: the text itself first. */
export function forms(said: string): string[] {
  const out = [said];
  const parts = said.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? "";
  const stem = withoutEnding(last);
  if (stem !== null) out.push([...parts.slice(0, -1), stem].join(" "));
  return out;
}

/** The Latin words of a name, honorifics gone. Text with no Kannada, Bengali or Tamil in it is read exactly as before. */
function nameWords(s: string): string[] {
  if (indicScript(s) === null)
    return withoutTrailing(
      toLatin(s)
        .split(" ")
        .filter((w) => !HONORIFICS.has(w)),
    );
  const out: string[] = [];
  for (const token of s.split(/\s+/)) {
    const own = indicScript(token) !== null;
    for (const w of toLatin(token).split(" ")) {
      if (w === "" || HONORIFICS.has(w) || (own && SCRIPT_HONORIFICS.has(w))) continue;
      // "শর্মাজি": the honorific written into the name
      const bare = own && w.length > 3 && w.endsWith("ji") ? w.slice(0, -2) : w;
      // Bengali ওয় is "w" ("ওয়াগন" is "wagon")
      out.push(indicScript(token) === "bn" ? bare.replace(/oy(?=[aeiou])/g, "w") : bare);
    }
  }
  return withoutTrailing(out);
}

/** toLatin, then w to v, ph to f, without the words ji, sahab and bhai, without spaces. */
export const nameKey = remembered((s: string): string =>
  nameWords(s).join("").replace(/w/g, "v").replace(/ph/g, "f"),
);

/**
 * The sound of a name, coarse on purpose: a transliteration out of Kannada, Bengali or Tamil only guesses the sound
 * (Tamil has one letter for k and g, for t and d, for p and b, and one for s, sh, ch and j). Equal sounds, with the
 * consonants alone, are the same name: "ஷர்மா", "சர்மா" and "Sharma" are all "Srm".
 */
export function sound(s: string): string {
  const key = nameKey(s)
    .replace(/ao$/, "av")
    .replace(/(.)\1+/g, "$1");
  // the vowel a name opens with is not told apart ("Iyer", "ஐயர்"), so a mark stands for it: a name of vowels has a skeleton
  const head = /^[aeiou]/.test(key) ? "^" : "";
  return (
    head +
    key
      .replace(/^y/, "j") // the Bengali, Tamil and Kannada letter for y opens "Joshi" and "Yadav" alike
      .replace(/chh|ch|sh|jh|j|s|z/g, "S")
      .replace(/kh|gh|g|q|c/g, "k")
      .replace(/th|dh|d/g, "t")
      .replace(/bh|ph|b|f|v/g, "p")
      .replace(/n[gk]h?/g, "n")
      .replace(/[aeiouhy]/g, "")
      .replace(/([^S])\1+/g, "$1") // "Swift" and "சுஇபட்" lose the v; two sibilants ("Joshi") stay two
  );
}

/** A name said in Kannada, Bengali or Tamil letters is the stored name when their sounds are equal. */
function sameSound(said: string, stored: string): boolean {
  const want = sound(stored);
  return want.length >= 2 && forms(said).some((f) => sound(f) === want);
}

/**
 * A romanised key for a name read out of an Indian script and one typed in Latin letters: no aspiration, sh as s, q as k,
 * ee/oo/au/ai folded, the a and e inside the word gone (the reading adds a schwa: "mehata"; people write "Verma" for
 * वर्मा), doubles single. The first and last letters stay, so Rathi/Rathod, Rane/Rana and Sharma/Verma stay apart.
 */
const romanKey = remembered((s: string): string => {
  const k = nameKey(s)
    .replace(/q/g, "k")
    .replace(/sh/g, "s")
    .replace(/([kgcjtdpb])h/g, "$1")
    .replace(/au/g, "o")
    .replace(/ai/g, "e")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u");
  return (k.charAt(0) + k.slice(1, -1).replace(/[ae]/g, "") + k.slice(-1)).replace(/(.)\1+/g, "$1");
});

/** `script` (an Indian script) and `latin` are one name: the known Latin spelling, else equal romanised keys. */
function sameRoman(script: string, latin: string): boolean {
  const key = nameKey(latin);
  if (key === "") return false;
  if (nameKey(latinName(script)) === key) return true;
  const r = romanKey(latin);
  return r.length >= 3 && forms(script).some((f) => romanKey(f) === r);
}

/** True when the two keys are equal, or the spoken forms are equal (5.5, "strict"). Empty never matches. */
export function sameStrict(
  said: string,
  stored: { name: string; spoken: string | null; aliases?: readonly string[] },
): boolean {
  const own = indicScript(said) !== null;
  for (const form of own ? forms(said) : [said]) {
    const key = nameKey(form);
    if (key !== "" && key === nameKey(stored.name)) return true;
    // A spelling the speech service gave for this name, which the shop fixed once (Phase 5).
    if (key !== "" && stored.aliases?.some((a) => nameKey(a) === key)) return true;
  }
  const spoken = stored.spoken === null ? "" : normDeva(stored.spoken);
  if (spoken !== "" && normDeva(said) === spoken) return true;
  // "राठी जी" is "Rathi ji", "वर्मा जी" is "Verma ji": a name in letters against a name in script, either way round
  if (isIndic(said)) {
    if ([stored.name, ...(stored.aliases ?? [])].some((n) => !isIndic(n) && sameRoman(said, n)))
      return true;
  } else if (stored.spoken !== null && isIndic(stored.spoken) && sameRoman(stored.spoken, said))
    return true;
  if (!own) return false;
  // a transliteration only guesses the sound: equal sounds are the name, for the name, its spoken form or an alias
  return (
    sameSound(said, stored.name) ||
    (stored.spoken !== null && sameSound(said, stored.spoken)) ||
    (stored.aliases?.some((a) => sameSound(said, a)) ?? false)
  );
}

// Common names as people write them in Latin: a letter-by-letter reading gives "Varma ji", "Ikabal ji" (30 Nov).
const KNOWN_LATIN: Record<string, string> = {
  वर्मा: "Verma",
  इकबाल: "Iqbal",
  इक़बाल: "Iqbal",
  हीरा: "Hira",
  पवार: "Pawar",
  कामत: "Kamat",
  निकम: "Nikam",
  सेन: "Sen",
  मणि: "Mani",
  मनी: "Mani",
  शर्मा: "Sharma",
  गुप्ता: "Gupta",
  मेहता: "Mehta",
  मेहरा: "Mehra",
  माधुरी: "Madhuri",
  राठौर: "Rathore",
  राठौड़: "Rathod",
  सिंह: "Singh",
  कोहली: "Kohli",
  विल्सन: "Wilson",
  यादव: "Yadav",
  खान: "Khan",
  पटेल: "Patel",
  जोशी: "Joshi",
  अग्रवाल: "Agarwal",
  चौहान: "Chauhan",
  मिश्रा: "Mishra",
  तिवारी: "Tiwari",
  पांडे: "Pandey",
  पाण्डेय: "Pandey",
  दुबे: "Dubey",
  ठाकुर: "Thakur",
  कुमार: "Kumar",
  सक्सेना: "Saxena",
  कपूर: "Kapoor",
  अय्यर: "Iyer",
  देशमुख: "Deshmukh",
  पाटिल: "Patil",
  राणे: "Rane",
  बोस: "Bose",
  दलाल: "Dalal",
  नायर: "Nair",
  राव: "Rao",
  अली: "Ali",
};

/** "Reddi ji": the Latin form of a name said in an Indian script, for a new record. Latin text is returned as said. */
export function latinName(s: string): string {
  if (!isIndic(s)) return s.trim();
  const words = s.trim().split(/\s+/);
  if (words.some((w) => KNOWN_LATIN[w] !== undefined))
    return words.map((w) => KNOWN_LATIN[w] ?? (w === "जी" ? "ji" : latinName(w))).join(" ");
  return (
    forms(s)
      .slice(-1)[0]
      ?.split(/\s+/)
      .flatMap((token) => {
        const own = indicScript(token) !== null;
        return toLatin(token)
          .split(" ")
          .filter((w) => w !== "" && !(own && SCRIPT_HONORIFICS.has(w) && w !== "ji"));
      })
      .map((w) =>
        ["ji", "sahab", "bhai"].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
      )
      .join(" ") ?? s
  );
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
  if (x === y) return true;
  if (Math.min(x.length, y.length) < 4 || !oneOff(x, y)) return false;
  // one consonant off also needs the vowels to agree (or be one off): "Madhuri" (aui) is not "Mishra" (ia)
  const va = nameKey(a).replace(/[^aeiou]/g, "");
  const vb = nameKey(b).replace(/[^aeiou]/g, "");
  return va === vb || oneOff(va, vb);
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

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length] ?? 0;
}

/**
 * The known names a said one nearly fits, nearest first and at most `max`: one letter off (two for a long name) or the
 * same sound, in Latin or an Indian script. A name that fits exactly is not near: it is the name.
 */
export function nearNames(said: string, known: readonly string[], max = 2): string[] {
  const key = nameKey(said);
  if (key.length < 3) return [];
  const heard = sound(said);
  const scored: { name: string; d: number }[] = [];
  for (const name of new Set(known)) {
    const other = nameKey(name);
    if (other === "" || other === key) continue;
    const d = distance(key, other);
    const limit = Math.min(key.length, other.length) >= 6 ? 2 : 1;
    // The sound merges s, sh, ch and j for the Tamil, Kannada and Bengali letters that cannot tell them apart; a name in
    // Devanagari or Latin tells them apart, so the first letter must match ("सिंह" is not "Jain").
    const alike =
      heard.length >= 2 &&
      heard === sound(name) &&
      (indicScript(said) !== null || key[0] === other[0]);
    if (d <= limit || alike) scored.push({ name, d });
  }
  return scored
    .sort((x, y) => x.d - y.d)
    .slice(0, max)
    .map((x) => x.name);
}
