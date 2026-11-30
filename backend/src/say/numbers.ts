// Tokenizer and number reading (design 4.4 "Numbers" and "Matching"; plan decision 10).
import { normDeva } from "./names.ts";
import {
  INDIC_AMBIGUOUS as KBT_AMBIGUOUS,
  INDIC_AND as KBT_AND,
  INDIC_HALF as KBT_HALF,
  INDIC_RUPEE as KBT_RUPEE,
  INDIC_SHIFT as KBT_SHIFT,
  INDIC_TENS as KBT_TENS,
  INDIC_UNITS as KBT_UNITS,
  INDIC_WORDS as KBT_WORDS,
} from "./numbersIndic.ts";
import { MR_NUMBERS } from "./numbersMr.ts";
import { TE_NUMBERS } from "./numbersTe.ts";

// Kannada, Bengali and Tamil, then Marathi and Telugu: one set of lists for the readers below.
const MORE_SHEETS = [MR_NUMBERS, TE_NUMBERS];
const INDIC_WORDS = [...KBT_WORDS, ...MORE_SHEETS.flatMap((x) => x.words)];
const INDIC_UNITS = [...KBT_UNITS, ...MORE_SHEETS.flatMap((x) => x.units)];
const INDIC_HALF = [...KBT_HALF, ...MORE_SHEETS.flatMap((x) => x.half)];
const INDIC_SHIFT = [...KBT_SHIFT, ...MORE_SHEETS.flatMap((x) => x.shift)];
const INDIC_TENS = [...KBT_TENS, ...MORE_SHEETS.flatMap((x) => x.tens)];
const INDIC_RUPEE = [KBT_RUPEE, ...MORE_SHEETS.map((x) => x.rupee)].join(" ").trim();
const INDIC_AMBIGUOUS = [KBT_AMBIGUOUS, ...MORE_SHEETS.map((x) => x.ambiguous)].join(" ").trim();
const INDIC_AND = [KBT_AND, ...MORE_SHEETS.map((x) => x.and)].join(" ").trim();

// value, Latin spellings, Devanagari spellings. Keys are folded when the map is built.
const WORDS: [number, string, string][] = [
  [1, "ek", "एक"],
  [2, "do", "दो"],
  [3, "teen", "तीन"],
  [4, "char, chaar", "चार"],
  [5, "paanch, panch, paach, pach", "पांच, पाँच"],
  [6, "chhe, chhah, chhai, cheh, chheh", "छह, छः, छे"],
  [7, "saat", "सात"],
  [8, "aath", "आठ"],
  [9, "nau, nao", "नौ"],
  [10, "das, dus", "दस"],
  [11, "gyarah, gyaarah", "ग्यारह"],
  [12, "barah, baarah", "बारह"],
  [13, "terah", "तेरह"],
  [14, "chaudah", "चौदह"],
  [15, "pandrah, pandraah, pandra", "पंद्रह, पन्द्रह"],
  [16, "solah, sola", "सोलह"],
  [17, "satrah, satra", "सत्रह"],
  [18, "atharah, athaarah, athara", "अठारह"],
  [19, "unnis, unnees, unees, unis", "उन्नीस"],
  [20, "bees, bis", "बीस"],
  [21, "ikkis, ikkees", "इक्कीस"],
  [22, "baais, baaees, bais", "बाईस"],
  [23, "teis, teees", "तेईस"],
  [24, "chaubis, chaubees", "चौबीस"],
  [25, "pachchis, pacchis, pachis, pachees", "पच्चीस"],
  [26, "chhabbis, chabbis", "छब्बीस"],
  [27, "sattais, sattaees", "सत्ताईस"],
  [28, "atthais, atthaees, atthaais", "अट्ठाईस, अठाईस"],
  [29, "untis, unatees, unattis, untees", "उनतीस"],
  [30, "tees, tis", "तीस"],
  [31, "ikattis, ikatis, ikatees", "इकतीस"],
  [32, "battis, batees", "बत्तीस"],
  [33, "taintis", "तैंतीस"],
  [34, "chauntis", "चौंतीस"],
  [35, "paintis", "पैंतीस"],
  [36, "chhattis, chattis", "छत्तीस"],
  [37, "saintis", "सैंतीस"],
  [38, "adtis, artis", "अड़तीस"],
  [39, "unataalis, untalis", "उनतालीस"],
  [40, "chaalis, chalis", "चालीस"],
  [41, "iktaalis, iktalis", "इकतालीस"],
  [42, "bayaalis, bayalis", "बयालीस"],
  [43, "taintaalis, tentalis", "तैंतालीस"],
  [44, "chauvaalis, chavalis", "चौवालीस, चवालीस"],
  [45, "paintaalis, paitalis, paintalis", "पैंतालीस"],
  [46, "chhiyaalis, chiyalis, chhiyalis", "छियालीस"],
  [47, "saintaalis, saitalis, saintalis", "सैंतालीस"],
  [48, "adtaalis, artalis, adtalis", "अड़तालीस"],
  [49, "unchaas, unanchas, unnaas, unnanchas, unchas, unnachas", "उनचास"],
  [50, "pachaas, pachas", "पचास"],
  [51, "ikyaavan, ikyavan, ikyawan", "इक्यावन"],
  [52, "baavan, bavan", "बावन"],
  [53, "tirpan, trepan", "तिरपन"],
  [54, "chauvan, chauwan", "चौवन"],
  [55, "pachpan", "पचपन"],
  [56, "chhappan, chappan", "छप्पन"],
  [57, "sattaavan, sattavan", "सत्तावन"],
  [58, "atthaavan, atthavan", "अट्ठावन"],
  [59, "unsath, unsaath", "उनसठ"],
  [60, "saath, sath", "साठ"],
  [61, "iksath", "इकसठ"],
  [62, "baasath, basath", "बासठ"],
  [63, "tirsath", "तिरसठ"],
  [64, "chaunsath, chausath", "चौंसठ"],
  [65, "painsath", "पैंसठ"],
  [66, "chhiyaasath, chiyasath", "छियासठ"],
  [67, "sadsath", "सड़सठ"],
  [68, "adsath", "अड़सठ"],
  [69, "unhattar, unahattar", "उनहत्तर"],
  [70, "sattar", "सत्तर"],
  [71, "ikahattar, ikhattar, ikyahattar", "इकहत्तर"],
  [72, "bahattar", "बहत्तर"],
  [73, "tihattar", "तिहत्तर"],
  [74, "chauhattar", "चौहत्तर"],
  [75, "pachhattar, pachattar", "पचहत्तर"],
  [76, "chhihattar", "छिहत्तर"],
  [77, "satahattar, sathattar, satattar", "सतहत्तर"],
  [78, "athahattar, athattar, athhattar", "अठहत्तर"],
  [79, "unyaasi, unasi, unyasi, unnasi", "उनासी"],
  [80, "assi", "अस्सी"],
  [81, "ikyaasi, ikyasi", "इक्यासी"],
  [82, "bayaasi, bayasi", "बयासी"],
  [83, "tiraasi, tirasi", "तिरासी"],
  [84, "chaurasi", "चौरासी"],
  [85, "pachaasi, pachasi", "पचासी"],
  [86, "chhiyaasi, chhiyasi, chiyasi", "छियासी"],
  [87, "sattaasi, sattasi", "सतासी"],
  [88, "atthaasi, atthasi", "अट्ठासी"],
  [89, "navaasi", "नवासी"],
  [90, "nabbe", "नब्बे"],
  [91, "ikyaanave, ikyanave", "इक्यानवे"],
  [92, "baanave", "बानवे"],
  [93, "tiraanave, tiranave", "तिरानवे"],
  [94, "chauraanave, chauranave", "चौरानवे"],
  [95, "pachaanave, pachanave", "पचानवे"],
  [96, "chhiyaanave, chhiyanave", "छियानवे"],
  [97, "sattaanave, sattanave", "सत्तानवे"],
  [98, "atthaanave, atthanave", "अट्ठानवे"],
  [99, "ninyaanave, ninyanave", "निन्यानवे"],
];

/** Digits of Devanagari, Bengali, Kannada and Tamil as ASCII. */
const asciiDigits = (s: string) =>
  s.replace(/[०-९০-৯೦-೯௦-௯]/g, (d) => {
    const c = d.codePointAt(0) ?? 0;
    const base =
      c >= 0xbe6 && c <= 0xbef
        ? 0xbe6
        : c >= 0xce6 && c <= 0xcef
          ? 0xce6
          : c >= 0x9e6 && c <= 0x9ef
            ? 0x9e6
            : 0x966;
    return String(c - base);
  });

// Kannada, Bengali and Tamil number words (native script), added beside the Hindi ones. Hundreds said as one word are
// here too ("পাঁচশো", "ಐನೂರು", "ஐந்நூறு"); a thousand or a lakh is a unit, below.
const MORE_WORDS: [number, string][] = [
  [1, "ಒಂದು এক ஒன்று"],
  [2, "ಎರಡು দুই দুটি இரண்டு"],
  [3, "ಮೂರು তিন மூன்று"],
  [4, "ನಾಲ್ಕು চার நான்கு"],
  [5, "ಐದು পাঁচ ஐந்து"],
  [6, "ಆರು ছয় ஆறு"],
  [7, "ಏಳು সাত ஏழு"],
  [8, "ಎಂಟು আট எட்டு"],
  [9, "ಒಂಬತ್ತು নয় ஒன்பது"],
  [10, "ಹತ್ತು দশ பத்து"],
  [11, "ಹನ್ನೊಂದು এগারো பதினொன்று"],
  [12, "ಹನ್ನೆರಡು বারো பன்னிரண்டு"],
  [15, "ಹದಿನೈದು পনেরো பதினைந்து"],
  [20, "ಇಪ್ಪತ್ತು কুড়ি இருபது"],
  [25, "ಇಪ್ಪತ್ತೈದು পঁচিশ இருபத்தைந்து"],
  [30, "ಮೂವತ್ತು ত্রিশ முப்பது"],
  [40, "ನಲವತ್ತು চল্লিশ நாற்பது"],
  [50, "ಐವತ್ತು পঞ্চাশ ஐம்பது"],
  [60, "ಅರವತ್ತು ষাট அறுபது"],
  [70, "ಎಪ್ಪತ್ತು সত্তর எழுபது"],
  [80, "ಎಂಬತ್ತು আশি எண்பது"],
  [90, "ತೊಂಬತ್ತು নব্বই தொண்ணூறு"],
  [100, "ಒಂದುನೂರು একশো একশ ஒருநூறு"],
  [200, "ಇನ್ನೂರು দুইশো দুশো இருநூறு இருநூற்று"],
  [300, "ಮುನ್ನೂರು তিনশো முந்நூறு"],
  [400, "ನಾನೂರು চারশো நானூறு"],
  [500, "ಐನೂರು পাঁচশো ஐந்நூறு"],
  [600, "ಆರುನೂರು ছয়শো அறுநூறு"],
  [700, "ಏಳುನೂರು সাতশো எழுநூறு"],
  [800, "ಎಂಟುನೂರು আটশো எண்ணூறு"],
  [900, "ಒಂಬೈನೂರು নয়শো தொளாயிரம்"],
];
const MORE_UNITS: [number, string][] = [
  [100, "ನೂರು ನೂರ শো நூறு"],
  [1000, "ಸಾವಿರ হাজার ஆயிரம்"],
  [100000, "ಲಕ್ಷ লক্ষ লাখ லட்சம்"],
];

const fold = (s: string) => asciiDigits(normDeva(s).toLowerCase());

/** 1 to 99, Latin and Devanagari spellings; keys are already folded. */
export const NUMBER_WORDS: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  for (const [value, latin, deva] of WORDS) {
    for (const spelling of `${latin}, ${deva}`.split(", ")) {
      const key = fold(spelling);
      const have = map.get(key);
      if (have !== undefined && have !== value)
        throw new Error(`number word ${key}: ${have} and ${value}`);
      map.set(key, value);
    }
  }
  for (const [value, list] of MORE_WORDS) for (const w of list.split(" ")) map.set(fold(w), value);
  for (const [value, list] of INDIC_WORDS)
    for (const w of list.split(" ")) {
      const key = fold(w);
      const have = map.get(key);
      if (have !== undefined && have !== value)
        throw new Error(`number word ${key}: ${have} and ${value}`);
      map.set(key, value);
    }
  return map;
})();

// English number words, read only beside a unit or a rupee word ("fifteen hundred", "five thousand rupees"), since
// "one", "two" and "ten" are ordinary words too.
const ENGLISH = new Map<string, number>(
  Object.entries({
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
  }),
);
const UNIT = new Map([
  ["sau", 100],
  ["so", 100],
  ["सौ", 100],
  ["hazaar", 1000],
  ["hazar", 1000],
  ["hajaar", 1000],
  ["hajar", 1000],
  ["हजार", 1000],
  ["hundred", 100],
  ["thousand", 1000],
  ["lakh", 100000],
  ["lakhs", 100000],
  ["lac", 100000],
  ["lacs", 100000],
  ["लाख", 100000],
]);
for (const [value, list] of [...MORE_UNITS, ...INDIC_UNITS])
  for (const w of list.split(" ")) UNIT.set(fold(w), value);
/** The words that name rupees. lexicon.ts builds its CURRENCY phrases from the same two lists. */
export const RUPEE_LATIN = "rupaye, rupay, rupees, rs";
export const RUPEE_DEVA = "रुपये, रुपए, रूपये, ರೂಪಾಯಿ, ರೂ, টাকা, রুপি, ரூபாய், ரூ";
const RUPEES = new Set(
  [...RUPEE_LATIN.split(","), ...RUPEE_DEVA.split(","), ...INDIC_RUPEE.split(" ")]
    .map((w) => fold(w.trim()))
    .filter(Boolean),
);
const HALF_WORDS = new Map([
  ["dedh", 1.5],
  ["derh", 1.5],
  ["डेढ", 1.5],
  ["dhai", 2.5],
  ["dhaai", 2.5],
  ["adhai", 2.5],
  ["adhaai", 2.5],
  ["ढाई", 2.5],
]);
// saadhe adds a half, sava a quarter; paune takes a quarter off
const SHIFT = new Map([
  ["saadhe", 0.5],
  ["sadhe", 0.5],
  ["saade", 0.5],
  ["sade", 0.5],
  ["saarhe", 0.5],
  ["sarhe", 0.5],
  ["साढे", 0.5],
  ["sava", 0.25],
  ["sawa", 0.25],
  ["savaa", 0.25],
  ["sawaa", 0.25],
  ["सवा", 0.25],
  ["paune", -0.25],
  ["pone", -0.25],
  ["poune", -0.25],
  ["पौने", -0.25],
]);
for (const [value, list] of INDIC_HALF)
  for (const w of list.split(" ")) HALF_WORDS.set(fold(w), value);
for (const [value, list] of INDIC_SHIFT) for (const w of list.split(" ")) SHIFT.set(fold(w), value);

export type Tok = {
  text: string; // as said
  norm: string; // lowercased, normDeva'd, Devanagari digits to ASCII
  clause: number;
  start: number; // offsets of text in the original string
  end: number;
  cur?: boolean; // a currency mark (₹, Rs, /-) came with this token
};

const D = "0-9०-९০-৯೦-೯௦-௯";
// One scan of the original string. Order matters: a thousands number before a plain word,
// a currency mark before a word. Everything else (quotes, brackets, hyphens) is a separator.
// A thousands number is 1,250 (groups of three) or 1,25,000 (Indian: the last group three, the rest two). A decimal
// is read only with a unit ("1.5 hazaar"), a suffix is 2k or 1500rs.
const PIECE = new RegExp(
  `(?<thousands>(?:[${D}]{1,2}(?:,[${D}]{2})+,[${D}]{3}|[${D}]+(?:,[${D}]{3})+)(?![${D}]))` +
    `|(?<pre>₹|(?<![\\p{L}\\p{M}\\p{N}])rs\\.?(?=\\s*[${D}]))` +
    `|(?<post>/-)` +
    `|(?<decimal>[${D}]+\\.[${D}]+(?![\\p{L}\\p{M}\\p{N}.]))` +
    `|(?<suffixed>[${D}]+(?:\\.[${D}]+)?(?:k|rs|rupaye|rupees)(?![\\p{L}\\p{M}\\p{N}]))` +
    `|(?<word>[\\p{L}\\p{M}\\p{N}\\u200c\\u200d]+)` +
    `|(?<brk>[,.?!;।॥…])`,
  "giu",
);

/** Words, with the clause of each. Clauses split at , . ? ! ; the danda and …; hyphens split words only. */
export function tokenize(text: string): { tokens: Tok[]; clauseOf: number[] } {
  const tokens: Tok[] = [];
  let clause = 0;
  let open = false; // the current clause has a token
  let mark = false; // a ₹ or Rs waits for its number
  for (const m of text.matchAll(PIECE)) {
    const g = m.groups ?? {};
    const start = m.index ?? 0;
    if (g.brk !== undefined) {
      if (open) clause++;
      open = false;
      mark = false;
    } else if (g.pre !== undefined) {
      mark = true;
    } else if (g.post !== undefined) {
      const prev = tokens[tokens.length - 1];
      if (prev) prev.cur = true;
    } else {
      const word = m[0];
      const tok: Tok = {
        text: word,
        norm: fold(word.replace(/,/g, "")),
        clause,
        start,
        end: start + word.length,
      };
      // fold() turns the dot of a decimal into a space, so a decimal and a suffixed number are read from the text
      const ascii = asciiDigits;
      if (g.decimal !== undefined) tok.norm = ascii(word);
      if (g.suffixed !== undefined) {
        // "2k" is 2000 and "1500rs" is 1500 with a currency mark: one number token
        const [, digits = "", suffix = ""] = /^([0-9०-९০-৯೦-೯௦-௯.]+)([a-z]+)$/i.exec(word) ?? [];
        if (suffix.toLowerCase() === "k")
          tok.norm = String(Math.round(Number(ascii(digits)) * 1000));
        else {
          tok.norm = ascii(digits);
          tok.cur = true;
        }
      }
      if (mark) tok.cur = true;
      mark = false;
      open = true;
      tokens.push(tok);
    }
  }
  return { tokens, clauseOf: tokens.map((t) => t.clause) };
}

const AND = new Set(["aur", "और", ...INDIC_AND.split(" ").map(fold)]);
// Tamil tens said apart from the unit ("இருபத்து ஐந்து"), and number words that are also ordinary words
const TENS = new Map<string, number>();
for (const [value, list] of INDIC_TENS) for (const w of list.split(" ")) TENS.set(fold(w), value);
const AMBIGUOUS = new Set(INDIC_AMBIGUOUS.split(" ").map(fold));

export type Num = { value: number; start: number; end: number; hasCurrencyMark: boolean };

type Term = { value: number; unit: number; next: number; ok: boolean };

function readTerm(toks: Tok[], i: number): Term | null {
  const first = toks[i];
  if (!first) return null;
  // the token at k, only inside this clause
  const at = (k: number) => (toks[k]?.clause === first.clause ? toks[k] : undefined);
  const whole = (k: number): number | null => {
    const t = at(k);
    if (!t) return null;
    if (/^\d+(\.\d+)?$/.test(t.norm)) return Number(t.norm);
    // "saath" is 60 and also "with" ("ke saath", "saath hi", "saath mein"). It is a number only where one can stand: a
    // currency mark or word follows, a unit follows ("saath hazaar"), or a unit comes before it ("ek sau saath").
    if (t.norm === "saath" || t.norm === "sath") {
      const near = (x: Tok | undefined) =>
        x !== undefined && (UNIT.has(x.norm) || RUPEES.has(x.norm));
      if (
        !t.cur &&
        !near(at(k + 1)) &&
        !(at(k - 1) !== undefined && UNIT.has(at(k - 1)?.norm ?? ""))
      )
        return null;
    }
    // an ordinary word too ("ஒரு" is "a"): a number only where one can stand, as "saath" above
    if (AMBIGUOUS.has(t.norm) && /^\P{ASCII}/u.test(t.norm)) {
      const near = (x: Tok | undefined) =>
        x !== undefined && (UNIT.has(x.norm) || RUPEES.has(x.norm) || x.cur === true);
      if (!t.cur && !near(at(k + 1)) && !near(at(k - 1))) return null;
    }
    return NUMBER_WORDS.get(t.norm) ?? null;
  };
  let q: number;
  let j = i + 1;
  const w = first.norm;
  const n = whole(i);
  const shift = SHIFT.get(w);
  if (n !== null) {
    q = n;
  } else if (TENS.has(w)) {
    // "இருபத்து ஐந்து": a tens word, then a one-digit word, is one number
    const m = whole(i + 1);
    q = TENS.get(w) ?? 0;
    if (m !== null && m < 10) {
      q += m;
      j = i + 2;
    }
  } else if (HALF_WORDS.has(w)) {
    q = HALF_WORDS.get(w) ?? 0;
  } else if (shift !== undefined) {
    const m = whole(i + 1);
    if (m !== null) {
      // "সাড়ে তিনশো": the half is of the hundred that the word says
      const word = !/^\d/.test(at(i + 1)?.norm ?? "");
      const scale = word && m >= 100 && m % 100 === 0 ? (m >= 1000 ? 1000 : 100) : 1;
      q = m + shift * scale;
      j = i + 2;
    } else if (shift !== 0.5 && UNIT.has(at(i + 1)?.norm ?? "")) {
      q = 1 + shift; // "sava sau", "paune sau"
    } else {
      return { value: 0, unit: 1, next: i + 1, ok: false };
    }
  } else if (UNIT.has(w)) {
    // "so" alone is the English word ("so the switch was faulty"); "so rupaye" is a hundred
    if (w === "so" && !first.cur && !RUPEES.has(at(i + 1)?.norm ?? "")) return null;
    q = 1;
    j = i; // the unit is the word itself
  } else {
    return null;
  }
  // "₹1150 so serviced": after digits, "so" is the English word; "do so", "paanch so" are hundreds
  const unitWord = at(j)?.norm ?? "";
  const unit = unitWord === "so" && /^\d/.test(w) ? 1 : (UNIT.get(unitWord) ?? 1);
  const value = q * unit;
  // "দুইশো পঞ্চাশ", "ಐನೂರು ಐವತ್ತು": a hundreds word said as one is a hundred in size, so a smaller part may follow
  const hundredWord = unit === 1 && n !== null && n >= 100 && n % 100 === 0 && !/^\d/.test(w);
  return {
    value,
    unit: hundredWord ? (n >= 1000 ? 1000 : 100) : unit,
    next: unit === 1 ? j : j + 1,
    ok: Number.isInteger(value) && value > 0,
  };
}

/** The largest amount a sentence can carry: nine digits, as a typed amount (routes/jobs.ts). A larger number is a
 * phone, an id or a slip, never rupees, and would not fit the integer column. */
export const MAX_AMOUNT = 999_999_999;

const MOBILE = /^(?:91|0)?[6-9]\d{9}$/;
/**
 * An Indian mobile number, never an amount: one long number, or groups ("98765 43210", "98 76 54 32 10") when the
 * sentence has a phone word (`groups`) or the first group has a plus sign ("+91 98765 43210"). Side by side amounts
 * that only happen to make ten digits ("65000 12000") stay money.
 */
export function phoneSpans(
  tokens: Tok[],
  text: string,
  groups: boolean,
): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i];
    const several = groups || (first !== undefined && text[first.start - 1] === "+");
    let digits = "";
    for (let j = i; j < Math.min(tokens.length, i + 6); j++) {
      const t = tokens[j];
      if (!t || t.clause !== first?.clause || !/^\d+$/.test(t.norm)) break;
      if (j > i && !several) break;
      digits += t.norm;
      if (MOBILE.test(digits)) {
        out.push({ start: i, end: j + 1 });
        i = j;
        break;
      }
    }
  }
  return out;
}

const EN_UNIT = new Map([
  ["hundred", 100],
  ["thousand", 1000],
]);
/** English number phrases: "fifteen hundred", "two thousand five hundred", "twenty five rupees", "seven fifty
 * rupees". Read only with a hundred or thousand in them, or a rupee word after them, because "one" and "ten" are
 * ordinary words too. Returns the amounts with their token ranges. */
function englishRuns(tokens: Tok[]): Num[] {
  const out: Num[] = [];
  const isNum = (t: Tok | undefined) =>
    t !== undefined && (ENGLISH.has(t.norm) || EN_UNIT.has(t.norm));
  for (let i = 0; i < tokens.length; i++) {
    if (!isNum(tokens[i])) continue;
    let j = i;
    // "and" joins inside a run: "one thousand two hundred and fifty"
    while (j < tokens.length && tokens[j]?.clause === tokens[i]?.clause) {
      if (isNum(tokens[j])) j++;
      else if (tokens[j]?.norm === "and" && isNum(tokens[j + 1]) && j > i) j++;
      else break;
    }
    let total = 0;
    let cur = 0;
    let unit = false;
    let ok = true;
    for (let k = i; k < j; k++) {
      const w = tokens[k]?.norm ?? "";
      const v = ENGLISH.get(w);
      if (w === "and") continue;
      if (v !== undefined) {
        const prev = tokens[k - 1]?.norm ?? "";
        const pv = ENGLISH.get(prev);
        // "seven fifty": a one-digit word before a tens word is hundreds
        if (pv !== undefined && pv < 10 && v >= 20 && cur === pv) cur = pv * 100 + v;
        else if (pv !== undefined && pv >= 20 && v < 10 && pv % 10 === 0 && cur % 100 === pv)
          cur += v;
        else if (pv !== undefined && !(pv >= 20 && v < 10)) ok = false;
        else cur += v;
      } else if (w === "hundred") {
        cur = (cur === 0 ? 1 : cur) * 100;
        unit = true;
      } else if (w === "thousand") {
        total += (cur === 0 ? 1 : cur) * 1000;
        cur = 0;
        unit = true;
      }
    }
    const value = total + cur;
    const rupee = RUPEES.has(tokens[j]?.norm ?? "") || tokens[i]?.cur === true;
    if (ok && value > 0 && (unit || rupee))
      out.push({ value, start: i, end: j, hasCurrencyMark: rupee && tokens[i]?.cur === true });
    i = j - 1;
  }
  return out;
}

/** Every whole number above zero, with its token range (end exclusive). Never joins across a clause break. */
export function findNumbers(tokens: Tok[]): Num[] {
  const out: Num[] = [];
  const english = englishRuns(tokens);
  let i = 0;
  while (i < tokens.length) {
    const run = english.find((x) => x.start === i);
    if (run) {
      out.push(run);
      i = run.end;
      continue;
    }
    const t = readTerm(tokens, i);
    if (!t) {
      i++;
      continue;
    }
    if (!t.ok) {
      i = t.next; // a failed term swallows its words: "saadhe teen" is not 3
      continue;
    }
    let total = t.value;
    let last = t.unit;
    let end = t.next;
    while (last > 1) {
      // "teen sau aur pachaas" is 350: an "aur" joins the next, smaller part
      const from = AND.has(tokens[end]?.norm ?? "") ? end + 1 : end;
      const s = readTerm(tokens, from);
      // the next part must be smaller than the unit before it: "teen hazaar ek sau aur 5350" is two amounts
      if (!s?.ok || s.unit >= last || s.value >= last || tokens[from]?.clause !== tokens[i]?.clause)
        break;
      total += s.value;
      last = s.unit;
      end = s.next;
    }
    out.push({
      value: total,
      start: i,
      end,
      hasCurrencyMark: tokens.slice(i, end).some((x) => x.cur),
    });
    i = end;
  }
  return out;
}
