// The last word on money before anything is saved (both paths: the rules and a model reading go through check()).
// It reads every amount the sentence says, with the words beside it (a cost, the bill, money taken, money still due),
// and refuses a reading that guesses: an amount said that has no place in it, money received above the bill, or item
// amounts said with no cost or charge word beside a separate figure ("TV 200, fan 400, I took 1000": the 600 may be
// the bill's lines or what the parts cost). Then the speaker is asked, with each reading the sentence allows.
import type { Line } from "@kaamkosh/shared/strings";
import type { Card } from "@kaamkosh/shared/types";
import { grouped } from "../display.ts";
import { SENSE_SOFT_RATIO } from "./amountSense.ts";
import {
  COST_AFTER,
  COST_AFTER_BARE,
  COST_BEFORE,
  COST_LEAD,
  COST_SET,
  DISCOUNT,
  FULL_PAID,
  findPhrase,
  HALF_PAID,
  matchAt,
  PENDING,
  type Phrase,
  phrases,
  RECEIVED,
  TOOK,
} from "./lexicon.ts";
import { moneyWords } from "./moneyWords.ts";
import { findNumbers, phoneSpans, type Tok, tokenize } from "./numbers.ts";
import { parse } from "./parser.ts";
import type { MoneyReading, ParseCtx, Understood } from "./types.ts";

type Role = "cost" | "bill" | "received" | "due" | "advance" | "discount" | "line" | "loss";
export type Said = {
  value: number;
  role: Role | null;
  /** The thing named just before the amount ("TV" of "TV 200", "TV ke 200"), "" when none. */
  label: string;
  /** "200 each", "200 har ek": a price per piece. */
  each: boolean;
  /** "400, nahi nahi 450": the 400 is taken back. */
  retracted: boolean;
  /** "labour 600", "mazdoori 600": the speaker's labour. */
  labour?: boolean;
  start: number;
  end: number;
};

// Words said AFTER an amount that give its role ("400 liye", "300 ka aaya", "500 baaki").
const AFTER: [Role, Phrase[]][] = [
  [
    "loss",
    phrases(
      "ka nuksan, ka nuksaan, ka loss, nuksan, nuksaan, loss",
      "का नुकसान, नुकसान, ನಷ್ಟ, ক্ষতি, நஷ்டம்",
    ),
  ],
  // a task's price: "1550 ka kaam", "charged 3150 for that"
  [
    "cost",
    phrases(
      "",
      "ರೂಪಾಯಿಗೆ ಬಂತು, ರೂಪಾಯಿಗೆ ಸಿಕ್ಕಿತು, ಕ್ಕೆ ಬಂತು, টাকায় এল, টাকায় এসেছে, টাকায় এলো, ரூபாய்க்கு வந்தது, ரூபாய்க்கு கிடைத்தது",
    ),
  ],
  [
    "line",
    phrases(
      "alag, extra, upar se, for that, for it, for this, ka kaam, ka kaam kiya, rupaye ka kaam, rs ka kaam, ki repair",
      "का काम, का काम किया",
    ),
  ],
  [
    "discount",
    [
      ...DISCOUNT,
      ...phrases(
        "ki chhoot, ki chhut, chhoot, chhut, discount diya, ka discount, off",
        "की छूट, छूट, का डिस्काउंट, ರಿಯಾಯಿತಿ, ছাড়, தள்ளுபடி",
      ),
    ],
  ],
  [
    "advance",
    phrases(
      "advance, advance diya, advance diye, advance mila, as advance",
      "एडवांस, ಅಡ್ವಾನ್ಸ್, অ্যাডভান্স, அட்வான்ஸ்",
    ),
  ],
  [
    "due",
    [
      ...PENDING,
      ...phrases(
        "due, still due, is due, still pending, is pending, is remaining, remaining, baad mein, baad me, later, kal denge, kal dega",
        "बाद में, बाकी है",
      ),
    ],
  ],
  [
    "cost",
    [
      ...COST_AFTER,
      ...COST_AFTER_BARE,
      ...phrases(
        "ki laga, ke laga, ki lagi, cost, costs, costed, cost me, spent, kharcha hua, kharch hua, ka kharcha hua, ka saamaan, ka samaan, ka maal, ka part, ka parts, ke parts, ka spare, purchase, purchased, bought",
        "खर्च हुआ, खर्चा हुआ, का खर्च हुआ, ಖರ್ಚು, ಖರ್ಚಾಯಿತು, ಖರ್ಚಾಯ್ತು, ಖರ್ಚಾಗಿದೆ, খরচ, খরচ হলো, খরচ হল, খরচ হয়েছে, লাগল, লেগেছে, செலவு, செலவானது, செலவு ஆனது, செலவாச்சு",
      ),
    ],
  ],
  [
    "bill",
    phrases(
      "ka bill, ka bill bana, ki bill, charge, charge kiya, charge kiye, lunga, loonga, lungi, lenge, lena hai, lene hain, dena hai, abhi dena hai, abhi deni hai, bola, bataya, ka hai, ka total, total, banta hai, bana, ka kharcha, kharcha, fees, fee",
      "का बिल, का बिल बना, चार्ज किया, लूँगा, लूंगा, लूँगी, लेंगे, लेना है, लेने हैं, देना है, अभी देना है, बोला, बताया, का टोटल, बनता है, बना, का खर्चा, खर्चा, ಬಿಲ್, বিল, பில்",
    ),
  ],
  [
    "received",
    [
      ...RECEIVED,
      ...TOOK,
      ...phrases(
        "taken, diye, diya, de diye, de diya, got, collected, vasool, wasool, jama",
        "दिए, दिया, दिये, दे दिए, दे दिया, वसूल, जमा, ತೆಗೆದುಕೊಂಡೆ, ತಗೊಂಡೆ, குடுத்தாரு, குடுத்தார், கொடுத்தாரு, upi, cash, gpay, phonepe, online, यूपीआई, कैश, யூபிஐ, கேஷ், ಯುಪಿಐ, ইউপিআই, கிடைச்சுது, கிடைச்சது, வந்துச்சு, ಸಿಕ್ತು, পেলাম, ಕೊಟ್ಟರು, ಕೊಟ್ಟಿದ್ದಾರೆ, নিলাম, দিয়েছে, দিলেন, கொடுத்தார், கொடுத்தாங்க",
      ),
    ],
  ],
];
// Words said BEFORE an amount ("charged 1200", "took 400", "TV cost 100", "baaki 500").
const BEFORE: [Role, Phrase[]][] = [
  ["loss", phrases("loss, loss of, a loss of, nuksan, nuksan hua", "नुकसान")],
  // "labour 600", "service charge 300": a line of the bill, never the bill itself
  [
    "line",
    phrases(
      "uske, iske, jiske, for, labour, labor, labour charge, labor charge, mazdoori, majdoori, majduri, service charge, fitting charge, fitting, visiting charge",
      "उसके, इसके, जिसके, मज़दूरी, मजदूरी, लेबर, ಕೂಲಿ, মজুরি, கூலி",
    ),
  ],
  ["discount", phrases("discount, discount of, kam kiye, kam kiya")],
  ["advance", phrases("advance, advance of", "एडवांस")],
  [
    "due",
    phrases(
      "baaki, baki, balance, remaining, pending, due, rest, the rest, owes, owe, owed, udhaar, udhar",
      "बाकी, बाक़ी, बचा, उधार, बैलेंस, பேலன்ஸ், ಬ್ಯಾಲೆನ್ಸ್, ব্যালেন্স, ಬಾಕಿ, বাকি, பாக்கி, மீதி",
    ),
  ],
  [
    "cost",
    [
      ...COST_BEFORE,
      ...COST_LEAD,
      ...COST_SET,
      ...phrases(
        "cost, costs, costed, costing, cost me, spent, spare, spares, material, bought for, purchased for, kharcha, kharch",
        "खर्चा, खर्च",
      ),
    ],
  ],
  [
    "bill",
    phrases(
      "charged, charged him, charged her, charged them, charge, i will charge, bill, bill is, bill was, the bill is, total, total bill, kul, final, labour charge, fees, fee",
      "बिल, टोटल, कुल, ಬಿಲ್, ಒಟ್ಟು, ಟೋಟಲ್, বিল, মোট, টোটাল, பில், மொத்தம், டோட்டல், டோட்டல்",
    ),
  ],
  [
    "received",
    phrases(
      "took, i took, taken, got, i got, received, i received, collected, he paid, she paid, they paid, he paid me, he gave, he gave me, she gave me, they gave me, paid, unhone, usne, unse, maine unse, vasool",
      "उन्होंने, उसने, उनसे, मैंने उनसे",
    ),
  ],
];
const EACH = phrases(
  "each, per piece, per pc, a piece, apiece, har ek, harek, prati, ek ka, per",
  "हर एक, प्रति, एक का, ತಲಾ, ಪ್ರತಿ, প্রতিটা, প্রতিটি, ஒவ்வொன்றும், ஒவ்வொன்றுக்கும்",
);
const BACK_WORDS = new Set(
  "nahi nahin no sorry matlab galat wait not actually नहीं नही मतलब गलत ಅಲ್ಲ ಇಲ್ಲ ಇಲ್ಲಾ না নয় இல்லை இல்ல".split(
    " ",
  ),
);
/** Not money after a number: a count, a time, a day ("3 din", "10 baje", "2 fan" is a count below 50 anyway). */
const NOT_MONEY_AFTER = new Set(
  "din dino ghante ghanta minute min mins hafte hafta mahine mahina saal baje o'clock am pm days day hours hour weeks week tarikh percent % km kg litre liter model दिन घंटे घंटा मिनट हफ्ते महीने साल बजे नंबर तारीख".split(
    " ",
  ),
);
const NOT_MONEY_BEFORE = new Set(
  "job jobs number नंबर जॉब sector block phase gali सेक्टर model gst".split(" "),
);
// Words that are never the thing an amount is for.
const NOT_LABEL = new Set(
  "plus yahan yaha wahan ghar laga lage lagi bola bataya diya diye kiya kiye kiyi kar karke दिया दिए किया किए बदला बदली लगाया लगाए लगा लगे ठीक कर हाँ हां देखो बोला diya diye badla badli badle lagaya lagaye lagayi theek thik repair repaired change changed fix fixed replace replaced service serviced gaya gayi ho hua dekho achha accha nahi nahin no sorry matlab wait not haan ok okay um uh ka ke ki ko ne se mein me aur and the a an of for to is was his her their i he she it then phir toh to rs rupees rupaye rupay ₹ और का के की को ने से में फिर तो मैंने मैं ji jee sahab bhai जी".split(
    " ",
  ),
);
// Words that may sit between an amount and its role word ("400 rupaye liye"); a phrase such as "ka aaya" is one match
const SOFT = new Set(
  "still is hai rs rupees rupaye rupay rupaiye rupiya ₹ paise paisa hi bhi only रुपये रुपए रुपया पैसे ही भी টাকা ரூபாய் ರೂಪಾಯಿ".split(
    " ",
  ),
);
const CAME = new Set(
  "aaya aayi aaye aya ayi aye laga lagi lage pada padi pade आया आई आयी आए आये लगा लगी लगे पड़ा पड़ी".split(
    " ",
  ),
);
const HONORIFIC = /^(?:ji|jee|sahab|saab|bhai|babu|sir|जी|साहब|भाई|ಜಿ|জি|ஜி)$/i;
/** A vehicle plate said aloud ("KA 05 1234", "MH12 AB 4567"): its digits are never money. */
const STATES =
  "AP|AR|AS|BR|CG|GA|GJ|HR|HP|JH|KA|KL|MP|MH|MN|ML|MZ|NL|OD|OR|PB|RJ|SK|TN|TS|TR|UP|UK|UA|WB|AN|CH|DD|DL|JK|LA|LD|PY";
// "Swift DL 4521": a state code and the last four digits
const SHORT_PLATE = new RegExp(String.raw`\b(?:${STATES})[\s-]?\d{4}\b`, "g");
const PLATE = /\b[A-Z]{2}[\s-]?\d{1,2}(?:[\s-]?[A-Z]{1,3}[\s-]?|[\s-])\d{4}\b/gi;

function phraseAt(
  tokens: Tok[],
  from: number,
  to: number,
  list: [Role, Phrase[]][],
  last: boolean,
) {
  let found: Role | null = null;
  for (let i = from; i < to; i++)
    for (const [role, ps] of list) {
      const n = matchAt(tokens, i, ps);
      // a "before" phrase must end right before the amount, or with only a word or two between
      if (n > 0 && (!last || i + n >= to - 2)) {
        found = role;
        if (!last) return found;
        break;
      }
    }
  return found;
}

/** "200 ka wire", "150 ki tape": the thing named after the amount. */
function afterLabel(tokens: Tok[], end: number, clause: number | undefined): string | null {
  const of = tokens[end];
  const thing = tokens[end + 1];
  if (!of || !thing || of.clause !== clause || thing.clause !== clause) return null;
  if (!["ka", "ki", "ke", "का", "की", "के"].includes(of.norm)) return null;
  if (NOT_LABEL.has(thing.norm) || !/\p{L}/u.test(thing.text)) return null;
  if (AFTER.some(([, ps]) => matchAt(tokens, end, ps) > 0 || matchAt(tokens, end + 1, ps) > 0))
    return null;
  return thing.text;
}

/** Every amount the sentence says, with its role from the words beside it. Phones, plates, counts below 50 (unless
 * said with a rupee mark), times and days are left out. */
export function moneySaid(
  text: string,
  known: Set<string> = new Set(),
  owned: Set<string> = new Set(),
): Said[] {
  const { tokens } = tokenize(text);
  const phones = phoneSpans(tokens, text, /(phone|mobile|number|नंबर|मोबाइल|फोन)/i.test(text));
  const plates = [...text.matchAll(PLATE), ...text.matchAll(SHORT_PLATE)].map((m) => [
    m.index ?? 0,
    (m.index ?? 0) + m[0].length,
  ]);
  const nums = findNumbers(tokens).filter((n) => {
    const a = tokens[n.start];
    if (!a) return false;
    if (phones.some((p) => n.start >= p.start && n.start < p.end)) return false;
    if (plates.some(([s, e]) => a.start >= (s as number) && a.start < (e as number))) return false;
    if (n.value < 50 && !n.hasCurrencyMark) return false;
    // a vehicle's plate digits said to name it ("Swift 7821")
    if (!n.hasCurrencyMark && n.end - n.start === 1 && known.has(a.norm)) return false;
    if (n.hasCurrencyMark) return true;
    return (
      !NOT_MONEY_AFTER.has(tokens[n.end]?.norm ?? "") &&
      !NOT_MONEY_BEFORE.has(tokens[n.start - 1]?.norm ?? "")
    );
  });
  const out = nums.map((n, k) => {
    const clause = tokens[n.start]?.clause;
    const prevEnd = nums[k - 1]?.end ?? 0;
    const nextStart = nums[k + 1]?.start ?? tokens.length;
    let from = n.start;
    while (from > prevEnd && from > n.start - 4 && tokens[from - 1]?.clause === clause) from--;
    let to = n.end;
    while (to < nextStart && to < n.end + 4 && tokens[to]?.clause === clause) to++;
    // "kaam 2.5k ka", "kaam 800 ka hai": the work's price, said right after the word for it
    const lead =
      phraseAt(tokens, from, n.start, BEFORE, true) ??
      (["kaam", "काम"].includes(tokens[n.start - 1]?.norm ?? "") && n.start - 1 >= from
        ? "bill"
        : null);
    // "bearing ka 120 aaya", "switch ki 60 lagi": what a thing cost, the number inside the phrase
    const inside =
      ["ka", "ki", "ke", "का", "की", "के"].includes(tokens[n.start - 1]?.norm ?? "") &&
      CAME.has(tokens[n.end]?.norm ?? "") &&
      tokens[n.end]?.clause === clause;
    // "Gupta ji ka 1500 aaya", "Khan sahab ki Splendor ka 1500 aaya": the customer's money came in, not a part's cost
    const owner = tokens[n.start - 2];
    const ofPerson = HONORIFIC.test(owner?.text ?? "") || owned.has(owner?.norm ?? "");
    let role = inside
      ? ofPerson
        ? "received"
        : "cost"
      : lead === "line" && ["came", "aaya", "aayi"].includes(tokens[n.start - 2]?.norm ?? "")
        ? "cost"
        : lead === "line" || lead === "advance"
          ? lead
          : (afterRole(
              tokens,
              n.end,
              Math.min(to, n.end + 1 + (SOFT.has(tokens[n.end]?.norm ?? "") ? 1 : 0)),
              nextStart,
            ) ??
            lead ??
            nextClause(tokens, to, nextStart));
    // moneyWords' "charged him N, poora mil gaya" is what was said as "took N", "unse N liye": money taken
    if (role === "bill" && matchAt(tokens, n.end, FULL_PAID) > 0) role = "received";
    const before = tokens.slice(from, n.start).filter((t) => /\p{L}/u.test(t.text));
    const lab = before.filter(
      (t, i) =>
        !NOT_LABEL.has(t.norm) &&
        !HONORIFIC.test(before[i + 1]?.text ?? "") &&
        phraseAt([t], 0, 1, BEFORE, false) === null,
    );
    // "400, nahi nahi 450", "250 not 200" is the other way: the number after "not" is the one taken back
    const next = nums[k + 1];
    const between = next === undefined ? [] : tokens.slice(n.end, next.start);
    const backAfter =
      next !== undefined &&
      between.length <= 6 &&
      // the take-back word stands just before the number that replaces it ("200 liye, nahi nahi 250", "gas cost 700,
      // no no, gas cost 800"): at most two words (the thing said again) between
      between.findLastIndex((t) => BACK_WORDS.has(t.norm)) >= Math.max(0, between.length - 3);
    const prev = nums[k - 1];
    const notBefore =
      prev !== undefined && tokens[n.start - 1]?.norm === "not" && n.start - prev.end <= 1;
    return {
      value: n.value,
      role,
      label: afterLabel(tokens, n.end, clause) ?? lab.at(-1)?.text ?? "",
      each: matchAt(tokens, n.end, EACH) > 0,
      retracted: (backAfter && !notAfterNext(tokens, n.end, next?.start)) || notBefore,
      ...(lead === "line" &&
      !["charge", "charged", "charges"].includes(tokens[n.end]?.norm ?? "") &&
      [1, 2].some((d) => LABOUR_WORD.test(tokens[n.start - d]?.norm ?? ""))
        ? { labour: true }
        : {}),
      start: n.start,
      end: n.end,
    };
  });
  const anyGot = out.some((s) => s.role === "received" || s.role === "advance");
  for (const s of out) {
    const next = tokens.slice(s.end, s.end + 3).map((t) => t.norm);
    // "1500 aaya, 500 abhi dena hai": beside money received, what is still to give is due
    if (s.role === "bill" && anyGot && next.some((w) => ["dena", "deni", "देना", "देनी"].includes(w)))
      s.role = "due";
    // "battery ke 2400 paise baad mein denge": the money of the whole job is due, not that amount
    if (s.role === "due" && ["paise", "paisa", "पैसे", "पैसा"].includes(next[0] ?? "")) s.role = null;
  }
  // "chain 450 ki, clutch plate 700 ki, brake shoe 300 ki laga": one cost word said once for the whole list
  const OF = ["ka", "ki", "ke", "का", "की", "के"];
  for (let k = out.length - 2; k >= 0; k--) {
    const s = out[k];
    const n = out[k + 1];
    const of = tokens[s?.end ?? 0]?.norm ?? "";
    if (
      s &&
      n &&
      s.role === null &&
      n.role === "cost" &&
      OF.includes(of) &&
      tokens[n.end]?.norm === of
    )
      s.role = "cost";
  }
  // "gas 900 lagi, filter 150, bill 2500": an item amount said straight after a cost, in the same list, is a cost too
  for (let k = 1; k < out.length - 1; k++) {
    const [p, s, n] = [out[k - 1], out[k], out[k + 1]];
    if (
      p &&
      s &&
      n &&
      s.role === null &&
      s.label !== "" &&
      p.role === "cost" &&
      !p.retracted &&
      (n.role === "bill" || n.role === "received")
    )
      s.role = "cost";
  }
  // "parts 200 plus 300 plus 400": amounts joined to a cost are costs too
  for (let k = 1; k < out.length; k++) {
    const [p, s] = [out[k - 1], out[k]];
    const joint = p && s ? tokens.slice(p.end, s.start).map((t) => t.norm) : [];
    if (
      p &&
      s &&
      s.role === null &&
      p.role === "cost" &&
      joint.length === 1 &&
      ["plus", "+", "aur", "और", "and"].includes(joint[0] ?? "")
    )
      s.role = "cost";
  }
  // "200 aur 300 extra nahi": amounts said as not charged are no money
  for (const s of out) {
    if (s.role !== null) continue;
    const clause = tokens[s.start]?.clause;
    const tail = tokens.slice(s.end).filter((t) => t.clause === clause);
    if (tail.length > 0 && ["nahi", "nahin", "not", "नहीं"].includes(tail.at(-1)?.norm ?? ""))
      s.retracted = true;
  }
  // "200 liye, nahi nahi 250", "250 not 200, liye": the number that stands takes the role of the one taken back
  for (const [k, s] of out.entries()) {
    if (!s.retracted || s.role === null) continue;
    const other = [out[k + 1], out[k - 1]].find((o) => o && !o.retracted && o.role === null);
    if (other) other.role = s.role;
  }
  return out;
}

const LABOUR_WORD = /^(labou?r|mazdoori|majdoori|majduri|majdoor|mazdoor|मज़दूरी|मजदूरी|लेबर)$/iu;

export type CueReading = {
  bill: number;
  received: number;
  costs: { description: string; amount: number }[];
  lines: { description: string; amount: number }[];
};

/** The money as the role words alone give it, when every amount has exactly one place and the sums hold; else null. */
export function cueReading(said: Said[]): CueReading | null {
  let live = said.filter((s) => !s.retracted);
  if (live.length === 0) return null;
  // "labour 600, saman 900, 1500 liye": labour is a cost when a bill or money received is also said (alone it is the
  // income, a line of the bill, below)
  if (live.some((s) => s.role === "bill" || s.role === "received" || s.role === "advance"))
    live = live.map((s) => (s.role === "line" && s.labour === true ? { ...s, role: "cost" } : s));
  const of = (r: Role | null) => live.filter((s) => s.role === r);
  const one = (l: Said[]) =>
    new Set(l.map((s) => s.value)).size <= 1 ? (l[0]?.value ?? null) : undefined;
  const bare = of(null);
  const bill0 = one(of("bill"));
  const got0 = one([...of("received"), ...of("advance")]);
  const due = one(of("due"));
  const disc = one(of("discount"));
  if (bill0 === undefined || got0 === undefined || due === undefined || disc === undefined)
    return null;
  // a loss said is the readers' (the cost is worked out from the job's bill)
  if (of("loss").length > 0) return null;
  const costs = of("cost").map((s, i) => ({
    description: s.label || (s.labour ? "labour" : `item ${i + 1}`),
    amount: s.value,
  }));
  // the bill's lines: prices said as such ("uske 2200", "1550 ka kaam", "labour 600") and item amounts with no role
  const named = bare.filter((s) => s.label !== "");
  const loose = bare.filter((s) => s.label === "");
  if (loose.length > 1 || (loose.length === 1 && named.length > 0)) return null;
  // "fan ke 500 lage, TV ke 1000, mixer ke 100 lage": costs beside an item amount with no bill or money said: the item
  // may be a cost or the bill
  if (named.length > 0 && of("cost").length > 0 && bill0 === null && got0 === null) return null;
  const advanced = of("advance").length > 0;
  if (loose[0] && bill0 !== null) return null;
  const rows = [...of("line"), ...named].sort((a, b) => a.start - b.start);
  // "saadhe chaar sau rupaye, MCB ka dedh sau alag": an amount said alone beside priced lines is a line too
  if (loose[0] && rows.length > 0) rows.unshift(loose[0]);
  let bill = bill0 ?? (rows.length === 0 ? (loose[0]?.value ?? null) : null);
  const L = rows.reduce((a, s) => a + s.value, 0);
  const C = costs.reduce((a, x) => a + x.amount, 0);
  let lines: CueReading["lines"] = [];
  if (rows.length > 0) {
    // "gas 900 lagi, labour 600, total 1500": the labour and the parts passed on make the bill
    if (bill === null)
      bill =
        got0 === null ||
        (named.length === 1 && rows.length === 1 && C === 0 && got0 < L) ||
        (advanced && got0 < L)
          ? L
          : got0 === L || got0 === L + C
            ? got0
            : null;
    if (bill === null || (bill !== L && bill !== L + C)) return null;
    if (bill === L)
      lines = rows.map((s, i) => ({ description: s.label || `item ${i + 1}`, amount: s.value }));
  }
  let got = got0;
  if (bill === null && got !== null) bill = due !== null ? got + due : got;
  // "300 lage, 500 baaki": only money still due is said: that is the bill, none of it paid
  if (bill === null && got === null && due !== null) bill = due;
  if (bill === null) return null;
  if (disc !== null) {
    if (disc >= bill) return null;
    bill -= disc;
  }
  if (got === null) got = due !== null && due < bill ? bill - due : 0;
  if (got > bill || (due !== null && got0 !== null && got + due !== bill)) return null;
  return { bill, received: got, costs, lines };
}

/** The cue reading put on `out` (the bill, money in, the costs and the lines). */
function applyCue(out: Understood, c: CueReading, saidDue: boolean, paidForm = false): void {
  const f = out.fields;
  f.amount = c.bill;
  f.amount_kind = f.amount_kind ?? "charged";
  delete out.paid_now;
  delete out.discount;
  delete out.loss;
  if (c.received >= c.bill) {
    f.payment = paidForm ? null : "received";
    // a model's "received_now" equal to the bill stays in that form
    if (paidForm) out.paid_now = c.bill;
  } else if (c.received > 0) {
    f.payment = null;
    out.paid_now = c.received;
  } else f.payment = saidDue ? "pending" : f.payment === "received" ? null : f.payment;
  f.parts_cost = c.costs.length > 0 ? c.costs.reduce((a, x) => a + x.amount, 0) : null;
  if (c.costs.length > 1) out.cost_items = c.costs;
  else delete out.cost_items;
  if (c.lines.length > 1) out.items = c.lines;
  else delete out.items;
}
// "250 not 200": the 250 stands, the 200 after "not" is the one taken back
const LEADS = new Set(
  "received paid balance total bill charged got took advance pending due remaining cost spent".split(
    " ",
  ),
);
/** The role word after an amount. A word that also leads an amount ("received", "balance", "total") and stands right
 * before the next amount is that one's: "charged 6300 received 4450 balance 1850" said with no pause. */
function afterRole(tokens: Tok[], from: number, to: number, nextStart: number): Role | null {
  for (let i = from; i < to; i++)
    for (const [role, ps] of AFTER) {
      const n = matchAt(tokens, i, ps);
      if (n === 0) continue;
      const leads = LEADS.has(tokens[i]?.norm ?? "");
      if (leads && nextStart < tokens.length && i + n >= nextStart) continue;
      return role;
    }
  return null;
}
// "250 not 200, liye poore": a role word that opens the next clause, with no amount of its own, is the last amount's
function nextClause(tokens: Tok[], to: number, nextStart: number): Role | null {
  if (to >= tokens.length || tokens[to]?.clause === tokens[to - 1]?.clause) return null;
  if (nextStart < tokens.length && tokens[nextStart]?.clause === tokens[to]?.clause) return null;
  // "payment ho gaya" after a list is the whole bill paid, not the last amount's role
  if (matchAt(tokens, to, FULL_PAID) > 0) return null;
  return phraseAt(tokens, to, Math.min(nextStart, to + 1), AFTER, false);
}
const notAfterNext = (tokens: Tok[], from: number, to: number | undefined) =>
  to !== undefined && tokens[to - 1]?.norm === "not" && to - from <= 2;

const NOT_NAME = new Set(
  "gaya gayi gaye kiya kiye diya diye liya liye haan han ha nahi theek thik accha acha achha ok okay aur bas ho hai tha the thi to toh and yes thank thanks hello hi sab mila mile".split(
    " ",
  ),
);
/** Two different people named with an honorific ("Yadav ji ... Verma ji"). */
function twoNames(text: string): boolean {
  const names = [
    ...text.matchAll(
      /([\p{L}\p{M}]+)\s+(?:ji|jee|sahab|saab|bhai|babu|sir|जी|साहब|भाई|ಜಿ|জি|ஜி)(?![\p{L}\p{M}])/giu,
    ),
  ].map((m) => (m[1] ?? "").toLowerCase());
  return new Set(names.filter((n) => !NOT_NAME.has(n))).size >= 2;
}

const rs = (n: number) => `₹${grouped(n)}`;
const sum = (l: { amount: number }[]) => l.reduce((a, x) => a + x.amount, 0);

// A bill above the parts cost is normal (labour and the rest are in it): never blocked. Only a bill that looks implausible
// beside the cost gets a soft "please check" line on the read-back (pipeline.ts); the speaker confirms or corrects it.
/** Soft check (after the save) from this many times the parts cost; from 40x (and ₹10,000 more) or under half it is asked first (amountSense.ts). */
export const CHECK_HIGH_RATIO = SENSE_SOFT_RATIO;
/** ... and exceeds it by at least this many rupees (so ₹10 against ₹100 is not flagged). */
export const CHECK_HIGH_EXTRA = 1000;
/** Check when the bill is below this share of the parts cost (a big loss). A smaller loss only shows as "Loss". */
export const CHECK_LOSS_SHARE = 0.5;

/** The "please check" line for a bill and parts cost that do not fit, null when they look plausible or no cost is known. */
export function costCheck(bill: number, cost: number): Line | null {
  if (cost <= 0) return null;
  const high = bill >= cost * CHECK_HIGH_RATIO && bill - cost >= CHECK_HIGH_EXTRA;
  const low = bill < cost * CHECK_LOSS_SHARE;
  if (!high && !low) return null;
  const d = rs(Math.abs(bill - cost));
  const [b, c] = [rs(bill), rs(cost)];
  return low
    ? {
        en: `Please check: bill ${b} is far below your cost ${c}, a loss of ${d}. Confirm, or say the right amount.`,
        hi: `कृपया जाँच लीजिए: बिल ${b} आपके खर्च ${c} से बहुत कम है, नुकसान ${d}। सही है तो पक्का कीजिए, नहीं तो सही रकम बोलिए।`,
        kn: `ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ: ಬಿಲ್ ${b} ನಿಮ್ಮ ಖರ್ಚು ${c} ಕ್ಕಿಂತ ತುಂಬಾ ಕಡಿಮೆ, ನಷ್ಟ ${d}. ಸರಿಯಾಗಿದ್ದರೆ ದೃಢೀಕರಿಸಿ, ಇಲ್ಲದಿದ್ದರೆ ಸರಿಯಾದ ಮೊತ್ತ ಹೇಳಿ.`,
        bn: `দয়া করে দেখুন: বিল ${b} আপনার খরচ ${c} থেকে অনেক কম, ক্ষতি ${d}। ঠিক হলে নিশ্চিত করুন, নইলে সঠিক টাকা বলুন।`,
        ta: `தயவுசெய்து சரிபார்க்கவும்: பில் ${b} உங்கள் செலவு ${c}-ஐ விட மிகவும் குறைவு, இழப்பு ${d}. சரியென்றால் உறுதி செய்யுங்கள், இல்லையெனில் சரியான தொகையைச் சொல்லுங்கள்.`,
      }
    : {
        en: `Please check: bill ${b} is far above your cost ${c}, a profit of ${d}. Confirm, or say the right amount.`,
        hi: `कृपया जाँच लीजिए: बिल ${b} आपके खर्च ${c} से बहुत ज़्यादा है, मुनाफ़ा ${d}। सही है तो पक्का कीजिए, नहीं तो सही रकम बोलिए।`,
        kn: `ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ: ಬಿಲ್ ${b} ನಿಮ್ಮ ಖರ್ಚು ${c} ಕ್ಕಿಂತ ತುಂಬಾ ಹೆಚ್ಚು, ಲಾಭ ${d}. ಸರಿಯಾಗಿದ್ದರೆ ದೃಢೀಕರಿಸಿ, ಇಲ್ಲದಿದ್ದರೆ ಸರಿಯಾದ ಮೊತ್ತ ಹೇಳಿ.`,
        bn: `দয়া করে দেখুন: বিল ${b} আপনার খরচ ${c} থেকে অনেক বেশি, লাভ ${d}। ঠিক হলে নিশ্চিত করুন, নইলে সঠিক টাকা বলুন।`,
        ta: `தயவுசெய்து சரிபார்க்கவும்: பில் ${b} உங்கள் செலவு ${c}-ஐ விட மிக அதிகம், லாபம் ${d}. சரியென்றால் உறுதி செய்யுங்கள், இல்லையெனில் சரியான தொகையைச் சொல்லுங்கள்.`,
      };
}

/** The short spoken ask for a check: the full costCheck line stays on the receipt, only this is read aloud (each figure is
 * spoken once, in the read-back). kn, bn, ta are drafts, to be checked by a native speaker like the other drafts. */
export const COST_CHECK_ASK: Line = {
  en: "Please check that amount.",
  hi: "रकम एक बार देख लीजिए।",
  kn: "ದಯವಿಟ್ಟು ಆ ಮೊತ್ತವನ್ನು ಒಮ್ಮೆ ನೋಡಿ.",
  bn: "দয়া করে টাকার অঙ্কটা একবার দেখে নিন।",
  ta: "தயவுசெய்து அந்தத் தொகையைச் சரிபாருங்கள்.",
};

/** A reading as the sentence the rules read exactly, so a tapped choice saves just that. */
function sentenceOf(r: Omit<MoneyReading, "text" | "title">, who: string, work: string): string {
  const parts = [who, work].filter((s) => s.trim() !== "");
  for (const c of r.costs) parts.push(`${c.description} ke ${c.amount} lage`);
  for (const l of r.lines) parts.push(`${l.description} ke ${l.amount}`);
  if (r.bill !== null) parts.push(`bill ${r.bill}`);
  if (r.received !== null)
    parts.push(r.bill !== null && r.received >= r.bill ? "poora mil gaya" : `${r.received} mile`);
  return parts.join(", ");
}

function titleOf(r: Omit<MoneyReading, "text" | "title">): Line {
  const costs = sum(r.costs);
  const list = (l: { description: string; amount: number }[]) =>
    l.map((x) => `${x.description} ${rs(x.amount)}`).join(" + ");
  const en: string[] = [];
  const hi: string[] = [];
  if (r.lines.length > 0) {
    en.push(`Bill ${list(r.lines)} = ${rs(r.bill ?? 0)}`);
    hi.push(`बिल ${list(r.lines)} = ${rs(r.bill ?? 0)}`);
  } else if (r.bill !== null) {
    en.push(`Bill ${rs(r.bill)}`);
    hi.push(`बिल ${rs(r.bill)}`);
  }
  if (r.received !== null) {
    const full = r.bill !== null && r.received >= r.bill;
    en.push(full ? "received in full" : `received ${rs(r.received)}`);
    hi.push(full ? "पूरा मिला" : `${rs(r.received)} मिले`);
  }
  if (r.costs.length > 0) {
    en.push(`your cost ${list(r.costs)}${r.costs.length > 1 ? ` = ${rs(costs)}` : ""}`);
    hi.push(`आपका खर्च ${list(r.costs)}${r.costs.length > 1 ? ` = ${rs(costs)}` : ""}`);
    if (r.bill !== null) {
      const m = r.bill - costs;
      en.push(m < 0 ? `loss ${rs(-m)}` : `profit ${rs(m)}`);
      hi.push(m < 0 ? `नुकसान ${rs(-m)}` : `मुनाफ़ा ${rs(m)}`);
    }
  }
  return {
    en: en.join(" · "),
    hi: hi.join(" · "),
    kn: en.join(" · "),
    bn: en.join(" · "),
    ta: en.join(" · "),
  };
}

const reading = (
  r: Omit<MoneyReading, "text" | "title">,
  who: string,
  work: string,
): MoneyReading => ({
  ...r,
  text: sentenceOf(r, who, work),
  title: titleOf(r),
});

/** A reading is offered only when its sentence reads back as exactly that money: a tap must save what it shows. */
function readsBack(r: MoneyReading, ctx: ParseCtx): boolean {
  const u = parse(moneyWords(r.text), ctx);
  const f = u.fields;
  const got = u.paid_now ?? (f.payment === "received" ? (f.amount ?? 0) : 0);
  return (
    f.amount === r.bill &&
    got === (r.received ?? 0) &&
    (f.parts_cost ?? 0) === sum(r.costs) &&
    // item words the rules do not know stay in the work text, unitemised: the bill still reads back
    ((r.lines.length > 1 && u.items === undefined) ||
      sum(u.items ?? []) === (r.lines.length > 1 ? sum(r.lines) : 0))
  );
}

/** The readings a sentence allows, when its words do not settle which one it is; [] when they do. */
export function readingsOf(said: Said[], who: string, work: string): MoneyReading[] {
  const live = said.filter((s) => !s.retracted);
  const label = (s: Said, i: number) => s.label || `item ${i + 1}`;
  // "3 fan 200 each": 600 in all, or 200 in all
  const each = live.filter((s) => s.each);
  if (each.length === 1 && live.length === 1) return [];
  const bare = live.filter((s) => s.role === null && s.label !== "" && !s.each);
  const costs = live.filter((s) => s.role === "cost");
  const bills = live.filter((s) => s.role === "bill");
  const got = live.filter((s) => s.role === "received" || s.role === "advance");
  const anchor = bills[0] ?? got[0];
  // "2500 ka bill, 3000 mile": money taken above the bill said; the bill or the money is misheard
  const bill0 = bills[0];
  const got0 = got[0];
  if (
    bare.length === 0 &&
    bills.length === 1 &&
    got.length === 1 &&
    bill0 &&
    got0 &&
    got0.value > bill0.value
  ) {
    const rows = costs.map((s, i) => ({ description: label(s, i), amount: s.value }));
    return [
      reading({ lines: [], costs: rows, bill: got0.value, received: got0.value }, who, work),
      reading({ lines: [], costs: rows, bill: bill0.value, received: bill0.value }, who, work),
    ];
  }
  if (bare.length === 0 || anchor === undefined || bills.length > 1 || got.length > 1) return [];
  const priced = live.filter((s) => s.role === "line").reduce((a, s) => a + s.value, 0);
  const bareSum = bare.reduce((a, s) => a + s.value, 0) + priced;
  const costSum = costs.reduce((a, s) => a + s.value, 0);
  // the item amounts (with any priced tasks) make the bill or the money taken: they are the bill's lines, as always
  if ([anchor.value, bills[0]?.value].some((v) => v === bareSum || v === bareSum + costSum))
    return [];
  // "fan 400, mixer 250, 2500 lunga": item prices that fall short of the one bill said, with no money taken, are what
  // the things cost him; they cannot be lines of that bill
  if (
    costs.length === 0 &&
    bills.length === 1 &&
    got.length === 0 &&
    bare.length >= 2 &&
    bareSum < anchor.value
  )
    return [];
  // "fan parts 400, mixer 250, switch 60, geyser 900, I will charge 2500, pending": four or more things, one marked
  // parts, all of them short of the one bill said: what the things cost him
  if (
    costs.length >= 1 &&
    bills.length === 1 &&
    got.length === 0 &&
    bare.length >= 2 &&
    bare.length + costs.length >= 4 &&
    bareSum + costSum < anchor.value
  )
    return [];
  // "fan 1200, parts 700, MCB 450, parts 250, unhone 900 diye": prices with their costs and no bill said: the prices
  // are the bill's lines, and the money taken is part of it
  if (
    costs.length >= 2 &&
    bills.length === 0 &&
    bare.length >= 2 &&
    got.length === 1 &&
    got[0]?.role === "received" &&
    got[0].value < bareSum &&
    costSum < bareSum
  )
    return [];
  const asCost = costs.map((s, i) => ({ description: label(s, i), amount: s.value }));
  const bareRows = bare.map((s, i) => ({ description: label(s, i), amount: s.value }));
  // "TV repair 1000, fan 500, advance 300": an advance is a part of the items' bill
  if (
    costs.length === 0 &&
    bills.length === 0 &&
    got[0]?.role === "advance" &&
    got[0].value < bare.reduce((a, s) => a + s.value, 0)
  )
    return [];
  // "1.2 lakh ka solar panel lagaya, 50000 advance mila": one thing's price and a part of it paid
  // (an advance said beside a cost: "inverter 12000, battery 9000 laga, 6000 advance mila")
  if (
    bare.length === 1 &&
    (costs.length === 0 || got[0]?.role === "advance") &&
    bills.length === 0 &&
    got[0] &&
    bare[0] &&
    got[0].value < bare[0].value
  )
    return [];
  const bill = bills[0]?.value ?? got[0]?.value ?? null;
  const received = got[0]?.value ?? null;
  const out: MoneyReading[] = [];
  // the item amounts are what the parts cost the speaker; the other figure is the bill
  out.push(reading({ lines: [], costs: [...asCost, ...bareRows], bill, received }, who, work));
  // the item amounts are the bill's lines; money taken above that bill is read as the bill paid in full
  if (!bills[0] || bills[0].value === bareSum)
    out.push(
      reading(
        {
          lines: bareRows,
          costs: asCost,
          bill: bareSum,
          received: received === null ? null : Math.min(received, bareSum),
        },
        who,
        work,
      ),
    );
  return out;
}

/**
 * The guard, run on a reading about to be saved (`out`, changed in place). Returns readings to ask about, or [] with
 * `dropped` true when the money was removed because it cannot be trusted and there is no clean reading to offer.
 */
export function guardMoney(
  out: Understood,
  text: string,
  ctx: ParseCtx,
): { ask: MoneyReading[]; dropped: boolean } {
  const r = guardRaw(out, text, ctx);
  if (r.ask.length === 0) return r;
  const ask = r.ask.filter((x) => readsBack(x, ctx));
  return ask.length > 0 ? { ask, dropped: false } : { ask: [], dropped: true };
}

function guardRaw(
  out: Understood,
  text: string,
  ctx: ParseCtx,
): { ask: MoneyReading[]; dropped: boolean } {
  const f = out.fields;
  const paidForm = out.paid_now !== undefined && out.paid_now === f.amount;
  const said = moneySaid(
    text,
    new Set(ctx.entries.map((e) => e.plate_last4).filter((p): p is string => p !== null)),
    new Set(
      ctx.entries
        .flatMap((e) => [e.vehicle, e.customer])
        .flatMap((v) => (v ? tokenize(v).tokens.map((t) => t.norm) : [])),
    ),
  );
  const live = said.filter((s) => !s.retracted);
  const values = new Set(live.map((s) => s.value));
  const who = [out.target.customer_said, out.target.vehicle_said].filter(Boolean).join(" ");
  const work = f.work_done !== null && !/\d/.test(f.work_done) ? f.work_done : "";
  const clear = () => {
    f.amount = null;
    f.amount_kind = null;
    f.parts_cost = null;
    if (f.payment === "received") f.payment = null;
    delete out.paid_now;
    delete out.items;
    delete out.cost_items;
    delete out.discount;
    delete out.loss;
  };
  const asks = readingsOf(said, who, work);
  // "3 fan lagaye, 200 each": the price per piece times the count, or the figure as said
  const each = live.find((s) => s.each);
  const count =
    each &&
    findNumbers(tokenize(text).tokens).find(
      (n) => n.value >= 2 && n.value < 50 && n.end <= each.start,
    );
  if (each && count && f.amount !== count.value * each.value) {
    const base = { lines: [], costs: [], received: null };
    asks.push(
      reading({ ...base, bill: count.value * each.value }, who, work),
      reading({ ...base, bill: each.value }, who, work),
    );
  }
  // "TV 200, fan 400, he paid 600": item amounts that make the one other figure said are the bill's lines (and the money
  // taken, when it was taken): read so, whatever a reader made of them
  const bare = live.filter((s) => s.role === null && s.label !== "" && !s.each);
  const anchors = live.filter((s) => !bare.includes(s));
  const lineSum = bare.reduce((a, s) => a + s.value, 0);
  const one = anchors[0];
  if (
    asks.length === 0 &&
    bare.length >= 2 &&
    anchors.length === 1 &&
    one &&
    one.value === lineSum &&
    (one.role === "bill" || one.role === "received")
  ) {
    f.amount = lineSum;
    f.amount_kind = f.amount_kind ?? "charged";
    out.items = bare.map((s) => ({ description: s.label, amount: s.value }));
    delete out.paid_now;
    delete out.cost_items;
    f.parts_cost = null;
    f.payment = one.role === "received" ? "received" : f.payment === "received" ? null : f.payment;
  }
  // "bill 2000 tha, 100 kam kiye": a discount on the job's bill; the bill said with it has its place
  const takenOff =
    out.discount !== undefined && f.amount === null
      ? live
          .filter((s) => s.role !== "discount" && s.value > (out.discount ?? 0))
          .map((s) => s.value)
      : [];
  // "1500.50": rupees and paise, or a recogniser's dot inside a number said in words: never rounded on a guess
  if (/\d\.\d+(?=\s*(?:rs\b|rupees|rupaye|₹|liye|mile|lage|ka\b|ki\b|ke\b|[,.;।]|$))/i.test(text)) {
    clear();
    return { ask: [], dropped: true };
  }
  const anyMoney =
    f.amount !== null ||
    f.parts_cost !== null ||
    out.paid_now !== undefined ||
    out.discount !== undefined;
  if (asks.length > 0) {
    clear();
    return { ask: asks, dropped: false };
  }
  // "Yadav ji ka fan 300 liye aur Verma ji ka cooler 500 baaki": two people's money in one breath is never one job's
  if (twoNames(text) && live.length >= 2) {
    clear();
    return { ask: [], dropped: true };
  }
  const saidDue = live.some((s) => s.role === "due");
  // "pehle 3000 bola tha par 4000 lage": a quote changed is the readers' to weigh (roles.ts declines it too)
  const quoted = /\b(?:bola|bataya|kaha)\s+(?:tha|thi)\b|(?:बोला|बताया|कहा)\s+(?:था|थी)/i.test(
    text,
  );
  const cue0 = quoted ? null : cueReading(said);
  // "payment ho gaya", "paid in full": the whole bill, when no amount was said as money in
  const cue =
    cue0 && cue0.received === 0 && !saidDue && findPhrase(tokenize(text).tokens, FULL_PAID) !== null
      ? { ...cue0, received: cue0.bill }
      : cue0;
  if (!anyMoney) {
    // "both together 300 cost, took 800": the readers took no money, the role words settle it
    if (cue && values.size >= 2 && !twoNames(text)) applyCue(out, cue, saidDue, paidForm);
    return { ask: [], dropped: false };
  }
  // Money received above the bill: the bill or the money is misheard; both readings are offered.
  if (f.amount !== null && out.paid_now !== undefined && out.paid_now > f.amount) {
    const bill = f.amount;
    const got = out.paid_now;
    clear();
    const base = { lines: [], costs: [] };
    return {
      ask: [
        reading({ ...base, bill: got, received: got }, who, work),
        reading({ ...base, bill, received: bill }, who, work),
      ],
      dropped: false,
    };
  }
  // Every amount said has a place in the reading (the bill, money in, what is due, a cost, a line, a discount).
  const amount = f.amount;
  const paid = out.paid_now;
  const used = new Set<number>(
    [
      amount,
      paid,
      amount !== null && paid !== undefined ? amount - paid : null,
      f.parts_cost,
      out.discount,
      amount !== null && out.discount !== undefined ? amount + out.discount : null,
      out.loss,
      amount !== null && f.parts_cost !== null ? Math.abs(amount - f.parts_cost) : null,
      ...(out.items ?? []).map((x) => x.amount),
      ...(out.cost_items ?? []).map((x) => x.amount),
      ...takenOff,
      ...live.filter((s) => s.role === "loss").map((s) => s.value),
      ...live
        .filter((s) => s.role === "line" && amount !== null && s.value <= amount)
        .map((s) => s.value),
    ].filter((x): x is number => typeof x === "number"),
  );
  // an amount saved must be said, or be a sum of amounts said (lines, costs, paid and due)
  const sums = new Set<number>([...used].filter((v) => values.has(v)));
  const madeOf = (v: number | null | undefined) =>
    v === null ||
    v === undefined ||
    values.size === 0 ||
    values.has(v) ||
    (out.items !== undefined && sum(out.items) === v) ||
    (out.cost_items !== undefined && sum(out.cost_items) === v) ||
    [...sums].some((a) => values.has(v - a) || values.has(v + a));
  const unplaced = values.size >= 2 && [...values].some((v) => !used.has(v));
  // "1200, aadhe mile": half the bill is a sum no one said, but its words were
  const halfPaid =
    paid !== undefined &&
    amount !== null &&
    paid === Math.floor(amount / 2) &&
    findPhrase(tokenize(text).tokens, HALF_PAID) !== null;
  if (unplaced || !madeOf(amount) || !madeOf(f.parts_cost) || (!madeOf(paid) && !halfPaid)) {
    clear();
    // the readers left an amount out, or used one not said: the role words, when they settle it, give the reading
    if (cue && !twoNames(text)) {
      applyCue(out, cue, saidDue, paidForm);
      return { ask: [], dropped: false };
    }
    return { ask: [], dropped: true };
  }
  // "1200 ka bill, 50 kam kiya, 1150 liye": a discount said that the reading left in as money still due
  if (
    cue &&
    live.some((s) => s.role === "discount") &&
    cue.bill !== f.amount &&
    out.discount === undefined
  ) {
    applyCue(out, cue, saidDue, paidForm);
    return { ask: [], dropped: false };
  }
  // a number said as money taken or as a cost was read as a line of the bill (or the other way): the role words win
  const inItems = new Set((out.items ?? []).map((x) => x.amount));
  const inCosts = new Set((out.cost_items ?? []).map((x) => x.amount));
  const misused = live.some(
    (s) =>
      ((s.role === "received" || s.role === "advance") &&
        (inItems.has(s.value) || inCosts.has(s.value))) ||
      (s.role === "cost" && inItems.has(s.value)) ||
      (s.role === "line" && inCosts.has(s.value)),
  );
  if (cue && misused && !twoNames(text)) {
    clear();
    applyCue(out, cue, saidDue, paidForm);
    return { ask: [], dropped: false };
  }
  // the reading took a cost the role words name as the bill ("5000 kharcha, 400 liye": a loss, not a 5000 bill): the role
  // words are plain, the cue stands
  if (
    cue &&
    !twoNames(text) &&
    f.amount !== null &&
    cue.bill !== f.amount &&
    cue.costs.some((c) => c.amount === f.amount) &&
    cue.bill < f.amount
  ) {
    clear();
    applyCue(out, cue, saidDue, paidForm);
    return { ask: [], dropped: false };
  }
  // the role words settle the money one way and the reading says another: both are offered, nothing is guessed
  const got = out.paid_now ?? (f.payment === "received" ? (f.amount ?? 0) : 0);
  if (
    cue &&
    !twoNames(text) &&
    f.amount !== null &&
    (cue.bill !== f.amount ||
      (f.parts_cost ?? 0) !== sum(cue.costs) ||
      (cue.received > 0 && got > 0 && cue.received !== got))
  ) {
    const mine = {
      lines: out.items ?? [],
      costs:
        out.cost_items ??
        (f.parts_cost !== null ? [{ description: "parts", amount: f.parts_cost }] : []),
      bill: f.amount,
      received: got > 0 ? got : null,
    };
    clear();
    return {
      ask: [
        reading(
          {
            lines: cue.lines,
            costs: cue.costs,
            bill: cue.bill,
            received: cue.received > 0 ? cue.received : null,
          },
          who,
          work,
        ),
        reading(mine, who, work),
      ],
      dropped: false,
    };
  }
  // the same bill and costs, but the money taken was not read ("took 300", "900 ತೆಗೆದುಕೊಂಡೆ")
  if (
    cue &&
    cue.bill === f.amount &&
    (f.parts_cost ?? 0) === sum(cue.costs) &&
    cue.received > 0 &&
    f.payment !== "received" &&
    out.paid_now === undefined
  )
    applyCue(out, cue, saidDue, paidForm);
  return { ask: [], dropped: false };
}

/** The question asked in place of a save: what was heard, and each reading to tap. Nothing is saved until one is. */
export function askOutcome(
  readings: MoneyReading[],
  text: string,
  jobId: number | null,
): { card: Extract<Card, { kind: "question" }>; reply: Line; parts: { title: Line; line: Line } } {
  const heard = moneySaid(text)
    .filter((s) => !s.retracted)
    .map((s) => rs(s.value));
  const list = heard.join(", ");
  // the item amounts that may be the parts cost or the bill's lines: that is the whole question
  const items = (readings[1]?.lines ?? []).map((l) => rs(l.amount));
  const which: Line = {
    en: "Which is right?",
    hi: "कौन सा सही है?",
    kn: "ಯಾವುದು ಸರಿ?",
    bn: "কোনটা ঠিক?",
    ta: "எது சரி?",
  };
  const right: Line = {
    en: "Is this right?",
    hi: "क्या यह सही है?",
    kn: "ಇದು ಸರಿಯೇ?",
    bn: "এটা কি ঠিক?",
    ta: "இது சரியா?",
  };
  // one reading is a yes or no, never "Which is right?"
  const one = readings.length === 1 ? readings[0] : null;
  const and: Line = { en: "and", hi: "और", kn: "ಮತ್ತು", bn: "আর", ta: "மற்றும்" };
  const these = (l: keyof Line) =>
    items.length > 1 ? `${items.slice(0, -1).join(", ")} ${and[l]} ${items.at(-1)}` : "";
  const reply: Line = {
    en: `I heard ${list}. ${items.length > 1 ? `Are ${these("en")} your parts cost, or what you charged?` : one ? `${right.en} ${one.title.en}` : which.en}`,
    hi: `${list} सुना। ${items.length > 1 ? `क्या ${these("hi")} आपके पुर्ज़ों का खर्च हैं, या आपका बिल?` : one ? `${right.hi} ${one.title.hi}` : which.hi}`,
    kn: `${list} ಕೇಳಿಸಿತು. ${items.length > 1 ? `${these("kn")} ನಿಮ್ಮ ಬಿಡಿಭಾಗಗಳ ಖರ್ಚೇ, ಅಥವಾ ನೀವು ಹಾಕಿದ ಬಿಲ್ಲೇ?` : one ? `${right.kn} ${one.title.kn}` : which.kn}`,
    bn: `${list} শুনলাম। ${items.length > 1 ? `${these("bn")} কি আপনার যন্ত্রাংশের খরচ, নাকি আপনার বিল?` : one ? `${right.bn} ${one.title.bn}` : which.bn}`,
    ta: `${list} கேட்டது. ${items.length > 1 ? `${these("ta")} உங்கள் பாகங்களின் செலவா, அல்லது நீங்கள் வசூலித்த தொகையா?` : one ? `${right.ta} ${one.title.ta}` : which.ta}`,
  };
  return {
    card: {
      kind: "question",
      about: "money",
      choices: readings.map((r) => ({
        title: r.title.en,
        subtitle: "",
        text: r.text,
        title_t: r.title,
        ...(jobId !== null && { job_id: jobId }),
      })),
    },
    reply,
    parts: {
      title: one ? right : which,
      line: { en: list, hi: list, kn: list, bn: list, ta: list },
    },
  };
}
