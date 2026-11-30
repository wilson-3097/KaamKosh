// Marathi case endings, read as the Hindi words the parser already knows (draft by Claude, needs native review).
// Marathi glues "-कडे", "-ची" and the like to the last word of a name ("शर्मांकडे", "साहेबांची") and says "यांच्याकडे"
// for "ji ke yahan". The parser reads a name by its connector words, so the sentence is rewritten before it is read:
// "वर्मा यांच्याकडे" becomes "वर्मा जी के यहाँ". A text with no Marathi in it comes back as it was.
import { normDeva } from "./names.ts";
import type { ParseCtx } from "./types.ts";

// Words only Marathi uses: a sentence with one of them (or with a "-कडे" ending) is Marathi. The glued endings that
// Hindi words also end in ("उजाला", "सांचा") are cut only in such a sentence.
const MARKERS = new Set(
  (
    "आहे आहेत आहोत आहेस होता होती होते केले केला केली केलं झाले झाला झाली झालं घेतले घेतला घेतली घेतलं मिळाले मिळाला मिळाली " +
    "दिले दिला दिली बदलले बदलला बदलली बदलून लावले लावला लावली आणि पाहिजे लागेल लागतील यांच्या यांच्याकडे यांचा यांची " +
    "यांचे यांना यांनी साहेब साहेबांची साहेबांकडे होईल करा करून काय कधी किती नाही"
  )
    .split(" ")
    .map((w) => normDeva(w)),
);
// "यांच्याकडे": "of this person" said after a name, as the Hindi "ji" and a connector.
const STANDALONE = new Map<string, string>([
  ["यांच्याकडे", "जी के यहाँ"],
  ["यांच्याघरी", "जी के घर"],
  ["यांच्या", "जी के"],
  ["यांचा", "जी का"],
  ["यांची", "जी की"],
  ["यांचे", "जी के"],
  ["यांना", "जी को"],
  ["यांनी", "जी ने"],
]);
// the titles of the Hindi lists: a customer is stored as "Khan sahab"
const TITLE = new Map([
  ["साहेब", "साहब"],
  ["भाऊ", "भाई"],
]);
const HONORIFIC_BEFORE = new Set("जी जि साहेब साहब सर भाऊ भाई ताई काका दादा मॅडम शेठ".split(" "));
// a glued ending, longest first, and the Hindi connector it reads as. `sure`: an ending no Hindi word has.
const ENDINGS: { re: string; hindi: string; sure: boolean }[] = [
  { re: "ांच्याकडे", hindi: "के यहाँ", sure: true },
  { re: "ाच्याकडे", hindi: "के यहाँ", sure: true },
  { re: "ांकडे", hindi: "के यहाँ", sure: true },
  { re: "ाकडे", hindi: "के यहाँ", sure: true },
  { re: "ांच्या", hindi: "के", sure: false },
  { re: "ाच्या", hindi: "के", sure: false },
  { re: "ांचा", hindi: "का", sure: false },
  { re: "ांची", hindi: "की", sure: false },
  { re: "ांचे", hindi: "के", sure: false },
  { re: "ाचा", hindi: "का", sure: false },
  { re: "ाची", hindi: "की", sure: false },
  { re: "ाचे", hindi: "के", sure: false },
  { re: "ांना", hindi: "को", sure: false },
  { re: "ांनी", hindi: "ने", sure: false },
];
const DEVA_WORD = /[ऀ-ॣ०-ॿ]+/gu;

/** The first word of each customer's spoken name in the shop, in the form the parser compares. */
const customerWords = (ctx: ParseCtx): Set<string> =>
  new Set(
    ctx.entries.flatMap((e) =>
      [e.customer_spoken, ...e.customer_aliases]
        .filter((s): s is string => typeof s === "string")
        .flatMap((s) => normDeva(s).split(" ")),
    ),
  );

export function marathiToHindiEndings(text: string, ctx: ParseCtx): string {
  if (!/[ऀ-ॿ]/.test(text)) return text;
  const words = [...text.matchAll(DEVA_WORD)].map((m) => normDeva(m[0]));
  const marathi = words.some(
    (w) => MARKERS.has(w) || ENDINGS.some((e) => e.sure && w.endsWith(e.re)),
  );
  if (!marathi) return text;
  const known = customerWords(ctx);
  let prev = "";
  return text.replace(DEVA_WORD, (word, offset: number) => {
    const before = prev;
    prev = normDeva(word);
    if (TITLE.has(prev)) return TITLE.get(prev) ?? word;
    const whole = STANDALONE.get(prev);
    if (whole !== undefined) {
      return HONORIFIC_BEFORE.has(before) ? whole.replace(/^जी /, "") : whole;
    }
    // text.charAt(offset - 1) is the letter before: a word glued to a Latin letter is left alone
    if (offset > 0 && /[A-Za-z0-9]/.test(text.charAt(offset - 1))) return word;
    for (const e of ENDINGS) {
      if (!word.endsWith(e.re) || word.length - e.re.length < 2) continue;
      const stem = word.slice(0, -e.re.length);
      // "शर्मांकडे" is शर्मा and "खानांकडे" is खान: both come out as stem + ा + ं. A known name decides; else a name
      // that ends in a conjunct ("शर्म", "मल्होत्र", "गुप्त") is one with a final ा
      const withAa = `${stem}ा`;
      const pick = known.has(normDeva(withAa))
        ? withAa
        : known.has(normDeva(stem))
          ? stem
          : /्[क-ह]$/.test(stem)
            ? withAa
            : stem;
      const isKnown = known.has(normDeva(pick));
      // an ending a common noun carries too ("पंख्याचा", "पंख्यांचे") is cut only off a known name or a title
      if (!e.sure && !isKnown && /्य$/.test(stem)) continue;
      if (!e.sure && !isKnown && !e.re.startsWith("ां")) continue;
      return `${TITLE.get(pick) ?? pick} ${e.hindi}`;
    }
    return word;
  });
}
