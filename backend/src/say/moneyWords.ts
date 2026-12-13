// Everyday ways of saying the money that the sentence reader does not take as it is, put into the forms it does:
//  - "took 1200 from him", "he gave me 1200", "उनसे 1200 लिए": the job's total, paid. Read as "charged him 1200, poora mil gaya".
//  - "fixed fan for 400, fixed TV for 5000, took 1200 from him": amounts said with "for" beside several tasks, when they
//    do not add up to the total said, are what each cost (an estimate or a price list adds up to its bill).
//  - "जिसके 400 हुए": what it cost, as "जिसके 400 लगे".
import { findNumbers, NUMBER_WORDS, tokenize } from "./numbers.ts";

// a number ends in a digit: "charged 2,250" is 2250, never "2," (that misread a price list as costs)
const NUM = String.raw`(\d(?:[\d,]*\d)?)`;
// "took 1200, no, 1500 from him": a change of mind inside the phrase; the second number is the one meant
const FIX = String.raw`(?:\s*,?\s*(?:rs\.?|rupees|rupaye)?\s*,?\s*(?:no|sorry|nahi|matlab)\s*,?\s*(?:₹\s*)?(\d[\d,]*))?`;
const RS = String.raw`(?:\s*(?:rs\.?|rupees|rupaye|rupaiye|₹))?`;
const TOOK = new RegExp(
  String.raw`\b(?:i\s+)?(?:took|collected|got|received|take|collect)\s+(?:₹\s*)?${NUM}${RS}${FIX}${RS}\s+(?:from|se)\s+(?:him|her|them|the\s+customer|customer|ji|(?<who>[a-z]+\s+(?:ji|jee|sahab|saab|sir|bhai|madam|mam)))\b`,
  "gi",
);
const GAVE = new RegExp(
  String.raw`\b(?:he|she|they)\s+(?:gave|paid)\s+me\s+(?:₹\s*)?${NUM}${RS}${FIX}${RS}(?:\s+in\s+total)?\b(?!\s+(?:advance|now|first|already|so\s+far|more|extra))`,
  "gi",
);
const HINGLISH_TOOK = new RegExp(
  String.raw`\b(?:unse|usse|inse|isse)\s+(?:₹\s*)?${NUM}${RS}\s+(?:liye|liya|le\s+liye|le\s+liya)\b`,
  "gi",
);
const HINDI_TOOK = new RegExp(
  String.raw`(?:उनसे|उससे|इनसे)\s+(?:₹\s*)?${NUM}${RS}\s+(?:लिए|लिये|लिया|ले\s+लिए)`,
  "g",
);
const FOR_AMOUNT = new RegExp(String.raw`\bfor\s+(?:₹\s*|rs\.?\s*)?${NUM}\b`, "gi");
// the job's total said beside the "for" amounts: "charged him 1200", "charged 6600", "received 400", "total 2000"
const CHARGED = new RegExp(
  String.raw`\b(?:charged(?:\s+him)?|received|total|i\s+will\s+charge\s+him)\s+(?:₹\s*|rs\.?\s*)?${NUM}\b(?!\s*(?:rs\.?|rupees)?\s*for\b)`,
  "gi",
);
// a task's own price said with "charged ... for that": it counts with the "for" amounts
const CHARGED_FOR = new RegExp(
  String.raw`\bcharged\s+(?:₹\s*|rs\.?\s*)?${NUM}\s*(?:rs\.?|rupees)?\s+for\s+(?:that|it|this)\b`,
  "gi",
);
const HUE = /(जिसके|जिसमें|जिसमे|जिसका)\s+(\d[\d,]*)\s+(?:हुए|हुआ|हुई)/g;
const MUJHE_LAGE =
  /(?:जिसके|जिसमें|इसके|इसमें|उसके|उसमें)\s+(?:मुझे\s+)(\d[\d,]*)(?![\d,])(?:\s*(?:रुपया|रुपये|रुपए|rupees|rs))?(?:\s+(?:लगे|लगा|लगी|हुए|हुआ)|(?!\s*(?:मिले|मिला|दिए|दिये|दिया|लिए|लिया|लिये|बाकी|बाक़ी)))/g;
const ONES = "one|two|three|four|five|six|seven|eight|nine";
const TENS =
  "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen";
const TWO_HUNDREDS = new RegExp(
  String.raw`\b((?:${ONES})\s+hundred(?:\s+(?:and\s+)?(?:${TENS})(?:\s+(?:${ONES}))?|\s+(?:and\s+)?(?:${ONES}))?)\s+(?=(?:${ONES})\s+hundred\b)`,
  "gi",
);
const splitHundreds = (t: string) => t.replace(TWO_HUNDREDS, "$1, ");
const HALF_OF: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
};
const value = (s: string) => Number(s.replace(/,/g, ""));

/** `text` with these ways of saying money put into the forms the reader takes. */
/** "two hundred", "teen sau", "fifteen hundred" as digits, so the forms below see them; digits stay as they are. */
function wordsToDigits(text: string): string {
  const { tokens } = tokenize(text);
  let out = text;
  for (const n of findNumbers(tokens).reverse()) {
    const toks = tokens.slice(n.start, n.end);
    // only a phrase of two words or more ("two hundred", "teen sau"): a lone "do" is a verb as often as it is 2
    if (toks.length < 2 || toks.every((t) => /^[\d,.]+$/.test(t.norm))) continue;
    const a = toks[0] as (typeof toks)[0];
    const b = toks.at(-1) as (typeof toks)[0];
    out = `${out.slice(0, a.start)}${n.value}${out.slice(b.end)}`;
  }
  return out;
}

/** Words a speech service splits or runs together ("pay ment", "milgaye", "theekkiya"), put back as they are said. */
const SLIPS: [RegExp, string | ((...a: string[]) => string)][] = [
  [/\bpay\s+ment\b/gi, "payment"],
  // "18 सो रुपए": the recogniser's spelling of सौ (hundred) after a number
  [/(\d)\s+सो(?![\p{L}\p{M}])/gu, "$1 सौ"],
  // "5 so", "12 so": a one or two digit figure before so/sao is that many hundred (a longer figure keeps "1150 so serviced")
  [/(?<![\d,.])(\d{1,2})\s+(?:so|sao)(?![\p{L}\p{M}])/giu, "$1 सौ"],
  // "पांच सो", "पंद्रह सो": सो after a number word is सौ; "वो सो गया" is left alone
  [
    /([\p{L}\p{M}]+)\s+सो(?![\p{L}\p{M}])/gu,
    (m: string, w: string) => (NUMBER_WORDS.has(w) ? `${w} सौ` : m),
  ],
  [/\bmil(gaye|gaya|gayi)\b/gi, "mil $1"],
  [/\bho(gaya|gayi|gaye)\b/gi, "ho $1"],
  [/\bkar(diya|diye|di|do)\b/gi, "kar $1"],
  [/\b(theek|thik)(kiya|kiye|karo)\b/gi, "$1 $2"],
  [/\ble(liye|liya)\b/gi, "le $1"],
  // "Khan jis house": the speech service's "ji's"
  [/\b(ji)s(?=\s+(?:house|place|home|shop)\b)/gi, "$1"],
];
// "waiting for for the part", "charged charged 1600": a Latin word said twice in a row is said once. Hindi says some
// words twice on purpose ("baar baar trip", "dheere dheere"), and Devanagari is left alone; never a number word.
const STUTTER = /(?<![\p{L}\p{M}])([A-Za-z]{2,})(?:\s+\1)+(?![\p{L}\p{M}])/giu;
const TWICE_MEANT = new Set(
  "baar bar dheere dhire jaldi kabhi thoda thodi alag saath ghar kuch chhote bade roz paas haan han na nahi bye".split(
    " ",
  ),
);
const slips = (text: string) =>
  SLIPS.reduce((t, [re, to]) => t.replace(re, to as string), text).replace(
    STUTTER,
    (m, w: string) =>
      NUMBER_WORDS.has(w.toLowerCase()) || TWICE_MEANT.has(w.toLowerCase()) ? m : w,
  );

// "400 each", "400 per fan", "400 ke hisaab se", "400 ka rate": a price for one piece
const RATE_EACH =
  /(?<![\d,.])(\d[\d,]*)(\s*(?:rs|rupees|rupaye|rupaiye|₹))?\s+(?:each|per\s+[a-z]+|har\s+ek|ek\s+ka|ke\s+hisaab\s+se|ke\s+hisab\s+se|ke\s+rate\s+se)(?![\p{L}])/giu;
const COUNT_WORD: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
};
// a count of two to forty-nine pieces: a number followed by the thing counted, not by money
const COUNT_BEFORE =
  /(?<![\d,.₹])\b([2-9]|[1-4]\d|two|three|four|five|six|seven|eight|nine|do|teen|char|paanch)\s+(?!(?:rs|rupees|rupaye|rupaiye|liye|mile|baaki|sau|hazaar|hazar|lakh|hundred|thousand)\b)[A-Za-z\u0900-\u097F]/g;

export function moneyWords(text: string): string {
  let out = wordsToDigits(
    // "he paid eight hundred fifty four hundred is pending": two amounts, each with its own hundred
    splitHundreds(
      slips(text)
        // "one and a half thousand", "dedh hazaar" said the English way
        .replace(
          /\b(one|two|three|four|five|six|seven|eight|nine|ek|do|teen|char|paanch)\s+and\s+a\s+half\s+(thousand|lakh|hundred)\b/gi,
          (_, n: string, u: string) =>
            String(
              (HALF_OF[n.toLowerCase()] ?? 1) *
                ({ thousand: 1000, lakh: 100000, hundred: 100 }[u.toLowerCase()] ?? 1) +
                ({ thousand: 500, lakh: 50000, hundred: 50 }[u.toLowerCase()] ?? 0),
            ),
        ),
    ),
  )
    // a recogniser's split hundreds: "2 00", "2,00" (no Indian grouping ends in two digits) are 200
    .replace(/(?<![\d,.])([1-9])(?:\s|,)(00|000)(?![\d,])/g, "$1$2")
    // "4 50 liye": a lone digit and a two-digit number the recogniser split are one amount (450), only where a money
    // word or the end of the clause follows
    .replace(
      /(?<![\d,.])([1-9])\s([1-9]\d)(?![\d,])(?=\s*(?:rs\b|rupees|rupaye|rupaiye|₹|liye|liya|diye|diya|mile|mila|le\s+liye)|\s*[,.;]|\s*$)/giu,
      "$1$2",
    )
    // "2 fans at 400 each", "2 fan lagaye, 400 per fan": the count before the rate, times the rate, is the amount
    .replace(RATE_EACH, (m, rate: string, rs: string | undefined, at: number, whole: string) => {
      const count = [...whole.slice(0, at).matchAll(COUNT_BEFORE)].at(-1);
      const n = count ? Number(count[1]) || COUNT_WORD[(count[1] ?? "").toLowerCase()] : undefined;
      return n ? `${n * Number(rate.replace(/,/g, ""))}${rs ?? ""}` : m;
    })
    // "800, 700 nahi": a number said and then taken back at the end of the sentence goes
    .replace(
      /(\d[\d,]*)(\s*(?:rs|rupees|rupaye)?)\s*,\s*\d[\d,]*\s*(?:rs|rupees|rupaye)?\s+(?:nahi|nahin|nhi)\s*[.!]?\s*$/i,
      "$1$2",
    )
    // "200, cash received, plus 100 for the plug": an extra amount said with "plus ... for" adds to the first
    .replace(
      /(?<![\d,.])(\d{2,6})((?:\s*,?\s*(?:cash|upi|online|received|paid|rs|rupees)){0,3}),\s*plus\s+(?:rs\s*)?(\d{2,6})(\s+for\b[^,.\d]*)/gi,
      (_, a: string, mid: string, b: string, rest: string) =>
        `${Number(a) + Number(b)}${mid}, and${rest}`,
    )
    // "liye hazaar", "diye hazaar": a bare thousand said after the verb is 1000
    .replace(/\b(liye|liya|diye|diya|mile|mila)\s+(?:hazaar|hazar|hajaar)\b/gi, "$1 1000")
    .replace(/(लिए|लिये|लिया|दिए|दिये|दिया|मिले|मिला)\s+(?:हज़ार|हजार)(?![\p{L}\p{M}])/gu, "$1 1000")
    // "1k taken", "250 rupees taken": money taken
    .replace(/(\d[\d,]*k?)(\s*(?:rs|rupees|rupaye)?)\s+taken\b/gi, "$1$2 liye")
    // the dot of "Rs. 300" is an abbreviation's, not the end of a sentence
    .replace(/\b(rs)\.\s*(?=\d)/gi, "$1 ")
    // "received 5500, no, 6100": the number taken back goes, so the words before it say the one that stands
    .replace(/\b\d[\d,]*\s*,?\s*\b(?:no|sorry)\b\s*,?\s*(?=(?:₹|rs\.?)?\s*\d)/gi, "")
    // "cost redmi 400", "costed mi 200": a speech service's spelling of "cost me"
    .replace(/\b(cost|costed|costs)\s+(?:redmi|red\s+me|mi)\b/gi, "$1 me")
    // "it charged me 200": the part or the shop charged the speaker, so it is what the work cost
    .replace(/\b(it|that|which|this|they|the\s+shop|shop)\s+charged\s+me\b/gi, "$1 cost me")
    // "it cost me 200, it cost me 200": the same cost said twice is one cost
    .replace(
      /\b(cost(?:ed)?\s+me\s+(\d[\d,]*))(?:\s*,?\s*(?:and\s+)?(?:it\s+)?cost(?:ed)?\s+me\s+\2\b)+/gi,
      "$1",
    )
    .replace(/\b(ji|jee|sahab|bhai)['’]s\b/gi, "$1")
    // "Sharmaji", "Pandeyji's": the honorific written into the name, as speech services often do
    // (only where a name stands: before ka/ke/ki/'s/house/called or a pause, so "Balaji Electronics" stays)
    .replace(
      /\b([A-Za-z]{4,})ji(?:['’]s\b|(?=\s*(?:$|[,.;!?।]|\s(?:ka|ke|ki|ne|se|house|home|called|place)\b)))/g,
      "$1 ji",
    )
    .replace(TOOK, (...m) => {
      const who = (m.at(-1) as { who?: string }).who;
      return `${who ? `${who} ` : ""}charged him ${m[2] ?? m[1]}, poora mil gaya`;
    })
    .replace(GAVE, (_, n, fixed) => `charged him ${fixed ?? n}, poora mil gaya`)
    .replace(HINGLISH_TOOK, (_, n) => `charged him ${n}, poora mil gaya`)
    .replace(HINDI_TOOK, (_, n) => `charged him ${n}, poora mil gaya`)
    .replace(HUE, (_, who, n) => `${who} ${n} लगे`)
    // "जिसके मुझे 1000 रुपया लगे", "इसके मुझे 300 रुपया": what a task cost the speaker, in the form "जिसके 1000 लगे"
    .replace(MUJHE_LAGE, (_, n) => `जिसके ${n} लगे`)
    // "मैं उनसे ₹2000 लेने थे": the bill, said as what was to be taken
    .replace(
      /(?:(?:मैं|मैंने|main|maine)\s+)?(?:उनसे|उससे|unse|usse)\s+(?:₹\s*)?(\d[\d,]*)(?![\d,])\s*(?:रुपये|रुपए|rupees)?\s+(?:लेने\s+थे|लेने\s+हैं|लेना\s+था|लेने\s+के\s+थे|lene\s+the|lena\s+tha)/gu,
      "कुल $1",
    )
    // Speech comes with no commas: a cost said ("जिसके 200 लगे") and a state said ("स्क्रीन टूटी हुई थी") end their
    // clause, so the next task, finding or payment is read on its own
    .replace(/(?<=\s)(लगे|लगा|लगी|था|थी|थे|है|हैं|पड़ेगा|पड़ेगी|पड़ेंगे|चाहिए)(?=\s+[ऀ-ॿA-Za-z])/gu, "$1,");
  // the total is the last one said
  const total = [...out.matchAll(CHARGED)].at(-1);
  const fors = [...out.matchAll(FOR_AMOUNT)];
  if (total && fors.length >= 2) {
    const billed = value(total[1] as string);
    const sum = [...fors, ...out.matchAll(CHARGED_FOR)].reduce(
      (s, m) => s + value(m[1] as string),
      0,
    );
    // prices that add up to the bill are the bill's items; amounts that do not are what the tasks cost
    if (sum !== billed) out = out.replace(FOR_AMOUNT, (_, n) => `costed me ${n}`);
    // and the bill said again after them is only what they add up to: the items are the bill
    else if (
      /^charged\s+him\b/i.test(total[0]) &&
      !/^,\s*poora mil gaya/.test(out.slice((total.index ?? 0) + total[0].length))
    )
      out = out.slice(0, total.index) + out.slice((total.index ?? 0) + total[0].length);
  }
  // "fixed his fan, it cost me 200, I charged him 400": a worker who charged someone after the work has the money,
  // unless the sentence says some of it is still to come
  // "his fan me 200, I charged him 400": a speech service that dropped "cost" before "me 200"; beside a charge to the
  // customer, money to "me" is what the work cost
  if (CHARGED_PERSON.test(out))
    out = out.replace(
      /(?<!\b(?:cost|costs|costed|charged|charge|gave|give|paid|pay|took|told|to|for|let|send|sent)\s+)\bme\s+(?=(?:₹\s*|rs\.?\s*)?\d)/gi,
      "cost me ",
    );
  CHARGED_PERSON.lastIndex = 0;
  if (!PENDING_SAID.test(out) && !PAID_SAID.test(out))
    out = out.replace(CHARGED_PERSON, (m) => `${m}, poora mil gaya`);
  return out;
}
const CHARGED_PERSON = new RegExp(
  String.raw`\b(?:i\s+)?charged\s+(?:him|her|them)\s+(?:₹\s*|rs\.?\s*)?\d[\d,]*(?![\d,])${RS}(?!\s*,?\s*poora\s+mil)`,
  "gi",
);
const PAID_SAID =
  /\b(?:paid|received|mil\s+gaya|mila|mile|cash|upi|online|gpay|phonepe|sorry|no)\b|मिल गया|मिले|मिला/i;
const PENDING_SAID =
  /\b(?:baaki|baki|pending|due|later|baad|udhaar|udhar|advance|will|owes?|not\s+paid|nahi|nahin|abhi\s+nahi)\b|बाकी|बाक़ी|उधार|बाद में|नहीं/i;
