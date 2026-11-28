// Tokenizer and number reading (design 4.4 "Numbers" and "Matching"; plan decision 10).
import { normDeva } from "./names.ts";

// value, Latin spellings, Devanagari spellings. Keys are folded when the map is built.
const WORDS: [number, string, string][] = [
  [1, "ek", "एक"],
  [2, "do", "दो"],
  [3, "teen", "तीन"],
  [4, "char, chaar", "चार"],
  [5, "paanch, panch", "पांच, पाँच"],
  [6, "chhe, chhah, chhai", "छह, छः, छे"],
  [7, "saat", "सात"],
  [8, "aath", "आठ"],
  [9, "nau", "नौ"],
  [10, "das", "दस"],
  [11, "gyarah, gyaarah", "ग्यारह"],
  [12, "barah, baarah", "बारह"],
  [13, "terah", "तेरह"],
  [14, "chaudah", "चौदह"],
  [15, "pandrah, pandraah, pandra", "पंद्रह, पन्द्रह"],
  [16, "solah", "सोलह"],
  [17, "satrah", "सत्रह"],
  [18, "atharah, athaarah", "अठारह"],
  [19, "unnis, unnees, unees, unis", "उन्नीस"],
  [20, "bees", "बीस"],
  [21, "ikkis, ikkees", "इक्कीस"],
  [22, "baais, baaees", "बाईस"],
  [23, "teis, teees", "तेईस"],
  [24, "chaubis, chaubees", "चौबीस"],
  [25, "pachchis, pacchis, pachis, pachees", "पच्चीस"],
  [26, "chhabbis, chabbis", "छब्बीस"],
  [27, "sattais, sattaees", "सत्ताईस"],
  [28, "atthais, atthaees", "अट्ठाईस, अठाईस"],
  [29, "untis, unatees", "उनतीस"],
  [30, "tees", "तीस"],
  [31, "ikattis", "इकतीस"],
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
  [45, "paintaalis, paitalis", "पैंतालीस"],
  [46, "chhiyaalis, chiyalis", "छियालीस"],
  [47, "saintaalis, saitalis", "सैंतालीस"],
  [48, "adtaalis, artalis", "अड़तालीस"],
  [49, "unchaas, unanchas", "उनचास"],
  [50, "pachaas, pachas", "पचास"],
  [51, "ikyaavan, ikyavan", "इक्यावन"],
  [52, "baavan, bavan", "बावन"],
  [53, "tirpan, trepan", "तिरपन"],
  [54, "chauvan, chauwan", "चौवन"],
  [55, "pachpan", "पचपन"],
  [56, "chhappan, chappan", "छप्पन"],
  [57, "sattaavan, sattavan", "सत्तावन"],
  [58, "atthaavan, atthavan", "अट्ठावन"],
  [59, "unsath", "उनसठ"],
  [60, "saath, sath", "साठ"],
  [61, "iksath", "इकसठ"],
  [62, "baasath, basath", "बासठ"],
  [63, "tirsath", "तिरसठ"],
  [64, "chaunsath", "चौंसठ"],
  [65, "painsath", "पैंसठ"],
  [66, "chhiyaasath, chiyasath", "छियासठ"],
  [67, "sadsath", "सड़सठ"],
  [68, "adsath", "अड़सठ"],
  [69, "unhattar", "उनहत्तर"],
  [70, "sattar", "सत्तर"],
  [71, "ikahattar", "इकहत्तर"],
  [72, "bahattar", "बहत्तर"],
  [73, "tihattar", "तिहत्तर"],
  [74, "chauhattar", "चौहत्तर"],
  [75, "pachhattar, pachattar", "पचहत्तर"],
  [76, "chhihattar", "छिहत्तर"],
  [77, "satahattar", "सतहत्तर"],
  [78, "athahattar", "अठहत्तर"],
  [79, "unyaasi, unasi", "उनासी"],
  [80, "assi", "अस्सी"],
  [81, "ikyaasi", "इक्यासी"],
  [82, "bayaasi", "बयासी"],
  [83, "tiraasi", "तिरासी"],
  [84, "chaurasi", "चौरासी"],
  [85, "pachaasi", "पचासी"],
  [86, "chhiyaasi", "छियासी"],
  [87, "sattaasi", "सतासी"],
  [88, "atthaasi", "अट्ठासी"],
  [89, "navaasi", "नवासी"],
  [90, "nabbe", "नब्बे"],
  [91, "ikyaanave", "इक्यानवे"],
  [92, "baanave", "बानवे"],
  [93, "tiraanave", "तिरानवे"],
  [94, "chauraanave", "चौरानवे"],
  [95, "pachaanave", "पचानवे"],
  [96, "chhiyaanave", "छियानवे"],
  [97, "sattaanave", "सत्तानवे"],
  [98, "atthaanave", "अट्ठानवे"],
  [99, "ninyaanave, ninyanave", "निन्यानवे"],
];

const fold = (s: string) =>
  normDeva(s)
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String((d.codePointAt(0) ?? 0x966) - 0x966));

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
  ["hundred", 100],
  ["thousand", 1000],
  ["sau", 100],
  ["सौ", 100],
  ["hazaar", 1000],
  ["hazar", 1000],
  ["hajaar", 1000],
  ["hajar", 1000],
  ["हजार", 1000],
  ["lakh", 100000],
  ["lakhs", 100000],
  ["lac", 100000],
  ["lacs", 100000],
  ["लाख", 100000],
]);
/** The words that name rupees. lexicon.ts builds its CURRENCY phrases from the same two lists. */
export const RUPEE_LATIN = "rupaye, rupay, rupees, rs";
export const RUPEE_DEVA = "रुपये, रुपए, रूपये";
const RUPEES = new Set(
  [...RUPEE_LATIN.split(","), ...RUPEE_DEVA.split(",")].map((w) => fold(w.trim())),
);
const HALF_WORDS = new Map([
  ["dedh", 1.5],
  ["derh", 1.5],
  ["डेढ", 1.5],
  ["dhai", 2.5],
  ["dhaai", 2.5],
  ["ढाई", 2.5],
]);
// saadhe adds a half, sava a quarter; paune takes a quarter off
const SHIFT = new Map([
  ["saadhe", 0.5],
  ["sadhe", 0.5],
  ["saade", 0.5],
  ["साढे", 0.5],
  ["sava", 0.25],
  ["sawa", 0.25],
  ["सवा", 0.25],
  ["paune", -0.25],
  ["pone", -0.25],
  ["पौने", -0.25],
]);

export type Tok = {
  text: string; // as said
  norm: string; // lowercased, normDeva'd, Devanagari digits to ASCII
  clause: number;
  start: number; // offsets of text in the original string
  end: number;
  cur?: boolean; // a currency mark (₹, Rs, /-) came with this token
};

const D = "0-9०-९";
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
    `|(?<word>[\\p{L}\\p{M}\\p{N}]+)` +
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
      const ascii = (d: string) =>
        d.replace(/[०-९]/g, (x) => String((x.codePointAt(0) ?? 0x966) - 0x966));
      if (g.decimal !== undefined) tok.norm = ascii(word);
      if (g.suffixed !== undefined) {
        // "2k" is 2000 and "1500rs" is 1500 with a currency mark: one number token
        const [, digits = "", suffix = ""] = /^([0-9०-९.]+)([a-z]+)$/i.exec(word) ?? [];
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

const AND = new Set(["aur", "और"]);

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
    const en = ENGLISH.get(t.norm);
    if (en !== undefined) {
      const near = (x: Tok | undefined) =>
        x !== undefined && (UNIT.has(x.norm) || RUPEES.has(x.norm));
      return t.cur || near(at(k + 1)) || UNIT.has(at(k - 1)?.norm ?? "") ? en : null;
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
  } else if (HALF_WORDS.has(w)) {
    q = HALF_WORDS.get(w) ?? 0;
  } else if (shift !== undefined) {
    const m = whole(i + 1);
    if (m !== null) {
      q = m + shift;
      j = i + 2;
    } else if (shift !== 0.5 && UNIT.has(at(i + 1)?.norm ?? "")) {
      q = 1 + shift; // "sava sau", "paune sau"
    } else {
      return { value: 0, unit: 1, next: i + 1, ok: false };
    }
  } else if (UNIT.has(w)) {
    q = 1;
    j = i; // the unit is the word itself
  } else {
    return null;
  }
  const unit = UNIT.get(at(j)?.norm ?? "") ?? 1;
  const value = q * unit;
  return { value, unit, next: unit === 1 ? j : j + 1, ok: Number.isInteger(value) && value > 0 };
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

/** Every whole number above zero, with its token range (end exclusive). Never joins across a clause break. */
export function findNumbers(tokens: Tok[]): Num[] {
  const out: Num[] = [];
  let i = 0;
  while (i < tokens.length) {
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
      if (!s?.ok || s.unit >= last || tokens[from]?.clause !== tokens[i]?.clause) break;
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
