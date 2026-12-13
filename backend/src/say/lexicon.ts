// The parser's word lists: Appendix B of the design, copied row by row.
// One list serves both scripts: phrases are stored as normalised tokens and matched on Tok.norm.
import { INDIC_LISTS } from "./lexiconIndic.ts";
import { RUPEE_DEVA, RUPEE_LATIN, type Tok, tokenize } from "./numbers.ts";

export type Phrase = readonly string[];

/** A phrase word ending in * is a stem: it matches any token that starts with it ("ಬಂದ*" is ಬಂದಿದೆ, ಬಂದಿತು). */
function stemWords(entry: string): string[] {
  return entry
    .trim()
    .split(/\s+/)
    .map((raw) => {
      const norm = tokenize(raw.replace(/\*$/, ""))
        .tokens.map((t) => t.norm)
        .join("");
      return raw.endsWith("*") ? `${norm}*` : norm;
    })
    .filter((w) => w !== "" && w !== "*");
}

/** Does a phrase word (a whole word, or a stem ending in *) fit a token's norm? */
// Hindi as a speech service writes it mixes the scripts ("1500 का bill", "parts में 300 लगे"): a Latin phrase word also
// fits these words written in Devanagari.
const DEVA_AS_LATIN = new Map(
  (
    "का:ka के:ke की:ki को:ko में:mein मे:me से:se ने:ne है:hai हैं:hain था:tha थी:thi लगे:lage लगा:laga लगी:lagi " +
    "लिए:liye लिये:liye लिया:liya मिले:mile मिला:mila दिए:diye दिया:diya बाकी:baaki और:aur हुआ:hua हुए:hue " +
    "बोला:bola आया:aaya आए:aaye पैसे:paise एडवांस:advance सामान:saamaan माल:maal खर्चा:kharcha बिल:bill " +
    "टोटल:total पार्ट:part पार्ट्स:parts उसके:uske पूरा:poora मिल:mil गए:gaye गया:gaya कर:kar " +
    "किया:kiya किए:kiye बना:bana बनाया:banaya हो:ho गई:gayi रहा:raha चल:chal दे:de"
  )
    .split(" ")
    .map((pair) => pair.split(":") as [string, string]),
);
export const wordFits = (w: string, norm: string | undefined): boolean =>
  norm !== undefined &&
  (w.endsWith("*") ? norm.startsWith(w.slice(0, -1)) : norm === w || DEVA_AS_LATIN.get(norm) === w);

/** "a b, c d" and a Devanagari cell, as normalised token phrases. Empty entries and repeats are dropped. */
export function phrases(latin: string, deva = ""): Phrase[] {
  const seen = new Set<string>();
  const out: Phrase[] = [];
  for (const entry of `${latin},${deva}`.split(",")) {
    const words = entry.includes("*")
      ? stemWords(entry)
      : tokenize(entry).tokens.map((t) => t.norm);
    const key = words.join(" ");
    if (words.length > 0 && !seen.has(key)) {
      seen.add(key);
      out.push(words);
    }
  }
  return out;
}

// The phrases of a list by their first word, so a lookup reads only the phrases that can start at a token.
type Index = { by: Map<string, Phrase[]>; stems: Phrase[] };
const INDEX = new WeakMap<readonly Phrase[], Index>();
function indexOf(list: readonly Phrase[]): Index {
  let ix = INDEX.get(list);
  if (!ix) {
    ix = { by: new Map(), stems: [] };
    for (const p of list) {
      const w = p[0] ?? "";
      if (w.endsWith("*")) ix.stems.push(p);
      else {
        const group = ix.by.get(w);
        if (group) group.push(p);
        else ix.by.set(w, [p]);
      }
    }
    INDEX.set(list, ix);
  }
  return ix;
}

/** Length of the longest phrase of the list that starts at token i, or 0. */
export function matchAt(tokens: Tok[], i: number, list: readonly Phrase[]): number {
  const norm = tokens[i]?.norm;
  if (norm === undefined) return 0;
  const ix = indexOf(list);
  const alias = DEVA_AS_LATIN.get(norm);
  let best = 0;
  for (const group of [
    ix.by.get(norm),
    alias === undefined ? undefined : ix.by.get(alias),
    ix.stems,
  ])
    for (const p of group ?? [])
      if (p.length > best && p.every((w, k) => wordFits(w, tokens[i + k]?.norm))) best = p.length;
  return best;
}

/** The first match of any phrase of the list: a token range, end exclusive. */
export function findPhrase(
  tokens: Tok[],
  list: readonly Phrase[],
): { start: number; end: number } | null {
  for (let i = 0; i < tokens.length; i++) {
    const n = matchAt(tokens, i, list);
    if (n > 0) return { start: i, end: i + n };
  }
  return null;
}

// "undo" is often heard as "gandu" / "गंडू" by the speech engine: read as undo, only ever a whole short command.
export const UNDO = phrases(
  "hata do, hatao, hata dijiye, undo, cancel, undo it, undo that, undo this, undo the last job, undo last job, undo the last one, undo last, undo kar do, undo karo, undo kardo, undo kar dijiye, gandu, gundu, gandoo, undoo, undo it please, undo the last job please, undo please",
  "हटा दो, हटाओ, हटा दीजिए, अनडू, अनडू करो, अनडू कर दो, अनडू इट, अनडू दी लास्ट जॉब, अंडू, गंडू, गन्डू, गण्डू, गुंडू, गांडू",
);
export const NAHI_ALONE = phrases("nahi, nahin, nhi, galat hai", "नहीं, नही, गलत है");
/** "nahi, doosra wala": the same sentence, for the customer's next open job (Phase 4, quiet self-correction). */
export const OTHER_ONE = phrases(
  "doosra wala, dusra wala, doosra job, dusra job, doosra, dusra, doosri wali, doosri, other one, the other one, next one",
  "दूसरा वाला, दूसरा जॉब, दूसरा, दूसरी वाली, दूसरी",
);
// English: "sorry, make it 750", "change it to 750" correct the job just saved.
export const CORRECTION_START = phrases(
  "nahi, nahin, nhi, galat, sorry, oh sorry, make it, change it to",
  "नहीं, नही, गलत",
);
export const NEW_JOB = phrases(
  "naya job, new job, job banao, job bana do, job card banao",
  "नया job, नया काम, नया जॉब, न्यू जॉब, जॉब बनाओ, जॉब बना दो, job card बनाओ",
);

export const HISTORY = phrases("history");
/** "Sharma ji ki gaadi ka kya hua?": where a named job stands. */
export const STATUS_Q = phrases(
  "kya hua, kya hua tha, kya haal, kahan tak, kahan pahuncha, status, kab tak hogi, kab tak hoga, kab milegi, kab milega, ready hui, ready hua, tayyar hui, tayyar hua",
  "क्या हुआ, क्या हाल, कहाँ तक, कहां तक, स्टेटस, कब तक होगी, कब तक होगा, कब मिलेगी, कब मिलेगा, तैयार हुई, तैयार हुआ",
);
export const PAST_WORDS = phrases(
  "pehle, pahle, pichhli, pichhle, pichla, pichhla",
  "पहले, पिछली, पिछले, पिछला",
);
export const QUESTION_WORDS = phrases(
  "kya, kaun, kab, kahan, kyun, kitna, kitne, kitni",
  "क्या, कौन, कब, कहाँ, क्यों, कितना, कितने, कितनी",
);
export const COUNT_WORDS = phrases(
  "kitna, kitne, kitni, kaun se, kaun sa, kaunse, kaunsa, which",
  "कितना, कितने, कितनी, कौन से, कौन सा, कौनसे",
);
// the count pairs of 4.4 row 6, in the order they are tried
export const COUNT_WAIT = phrases("parts, wait");
export const COUNT_OK = phrases("OK, confirm");
export const COUNT_LATE = phrases("late, overdue");
export const COUNT_BAAKI = phrases("baaki, baki", "बाकी");
export const COUNT_OPEN = phrases("open, pending, chalu, khule, khula, khuli", "खुले, खुला, खुली");
export const PAYMENT_PENDING_Q = phrases(
  "paisa baaki, paise baaki, kiska baaki",
  "पैसा बाकी, पैसे बाकी, किसका बाकी",
);
export const TODAY_Q = phrases(
  "aaj kya hua, aaj kitna kaam hua, aaj kitne kaam hue",
  "आज क्या हुआ, आज कितना काम हुआ",
);
/** "kitna aaya" and its kin: a question about money earned, never a count of jobs. */
export const EARNED_Q = phrases(
  "kitna aaya, kitna aya, total aaya, total income, total kamai",
  "कितना आया, टोटल आया",
);
export const CONFIRM_ALL = phrases("sab theek hai, sab thik hai", "सब ठीक है");
export const CONFIRM_NAME = phrases("wala theek hai", "वाला ठीक है");

export const MONEY_WORDS = phrases(
  "rupaye, rupay, rupees, rs, liye, mile, mila, mil gaye, mil gaya, baaki, total, kul, bill, advance, ka kharcha, ka kharch, ka estimate, ka andaza, ka bill, ka total",
  "रुपये, रुपए, रूपये, लिए, लिये, मिले, मिला, मिल गए, मिल गया, बाकी, टोटल, कुल, बिल, एडवांस, का खर्चा, का खर्च, का एस्टीमेट, का अंदाज़ा, का अंदाजा, का बिल, का टोटल, ರೂಪಾಯಿ, ಬಾಕಿ, ಬಂತು, টাকা, বাকি, ரூபாய், பாக்கி, கிடைத்தது",
);
export const NEED_WORDS = phrases(
  "chahiye, padega, padegi, padenge, lagega, lagegi, lagenge",
  "चाहिए, चाहिये, पड़ेगा, पड़ेगी, पड़ेंगे, लगेगा, लगेगी, लगेंगे",
);
export const ESTIMATE_WORDS = [
  ...NEED_WORDS,
  ...phrases(
    "kharcha, kharch, estimate, estimated, quotation, quote, bataya hai, bataya, bol diya hai, lagbhag, takriban, approx, andaza, andaja",
    "खर्चा, खर्च, एस्टीमेट, अंदाज़ा, अंदाजा",
  ),
];
export const TOTAL_WORDS = phrases(
  "total, kul, bill, amount, rate, hisaab, hue",
  "कुल, टोटल, बिल, अमाउंट, रेट, हिसाब, हुए",
);
// "liye" counts only when it does not come after "ke": the parser checks that
export const RECEIVED = phrases(
  "upi se mile, upi se mila, upi se diye, upi se diya, gpay se mile, gpay se mila, gpay se diye, gpay se diya, phonepe se mile, phonepe se mila, paytm se mile, paytm se mila, cash se mile, cash se mila, cash se diye, cash se diya, cash mile, cash liye, liya, lia, cash liya, upi mile, upi mila, upi diye, upi diya, online mile, online mila, online diye, online diya, poora mil gaya, pura mil gaya, poora mila, pura mila, poore mile, pure mile, poora de diya, pura de diya, sab mil gaya, saara mil gaya, sab de diya, he paid, she paid, they paid, paid in full, paid full, got the money, got money, payment done, payment received, payment mil gaya, liye, mile, mila, paid in cash, paid by cash, paid cash, paid by upi, paid via upi, paid upi, paid online, paid by gpay, paid via gpay, gpay se aaya, gpay se aaye, phonepe se aaya, phonepe se aaye, paytm se aaya, upi se aaya, upi se aaye, online aaya, online aaye, gpay kar diya, phonepe kar diya, paytm kar diya, upi kar diya, online kar diya, wasool, collect kiye, collect kiya, payment ho gaya, payment aa gaya, cash diya, cash diye, cash mila, aaye, aaye hain, aa gaye, mil gaye, mil gaya, mil gayi, jama kiya, jama kiye, jama kar diye, jama kar diya, le liye, le liya, abhi diye, abhi diya, abhi mile, abhi mila, abhi liye, abhi liya, de diye, received, paid, advance diye, advance diya, advance mila, advance liya, aur diye, aur diya, aur de diye, aur de diya, aur mile, aur mila, bheje, bheja, bhej diye, bhej diya, transfer kiye, transfer kiya, de gaye, de gaya, de gayi, mil chuke, mil chuka, mil chuki, mil chuke hain, mil chuka hai, de chuke, de chuka, le chuka, le chuke, paid the rest, paid the remaining, paid the balance, paid everything, paid the full amount, gave another, gave me another, gave us another, gave me, gave us, paid me, paid us, paid another, baaki bhi de diya, baaki bhi de diye, baaki de diya, baaki de diye, baaki bhi mil gaya, baaki mil gaya, baaki ke paise de diye, baaki ke paise bhi de diye, baaki ke paise mil gaye, baaki paise de diye, baki bhi de diya, baki de diya, settled, all settled, settled up, hisaab settled, hisaab clear, hisab clear, clear kar diya",
  "मिल चुके, मिल चुका, मिल चुकी, मिल चुके हैं, मिल चुका है, दे चुके, दे चुका, ले चुका, ले चुके, बाकी भी दे दिया, बाकी भी दे दिए, बाकी दे दिया, बाकी भी मिल गया, बाकी के पैसे दे दिए, बाकी के पैसे भी दे दिए, पूरा मिल गया, पूरा मिला, पूरे मिले, पूरा दे दिया, सब मिल गया, लिए, लिये, लिया, मिले, अभी दिए, अभी दिया, अभी मिले, अभी लिए, आए, आए हैं, आ गए, मिल गए, मिल गया, मिल गई, जमा किया, जमा किए, ले लिए, ले लिया, दे दिए, दे दिये, एडवांस दिया, एडवांस दिए, एडवांस मिला, और दिए, और दिया, और दे दिए, और दे दिया, और मिले, भेजे, भेजा, भेज दिए, भेज दिया, दे गए, दे गया, दे गई, ಬಂತು, ಸಿಕ್ಕಿತು, ಸಿಕ್ಕಿದೆ, পেয়েছি, পেলাম, নিয়েছি, கிடைத்தது, வாங்கினேன், வந்தது",
);
/** "poora mil gaya": the whole bill, so it needs no amount before it. */
export const FULL_PAID = phrases(
  "poore mil gaye, pure mil gaye, poori mil gayi, saare mil gaye, sab mil gaye, poora mil gaya, pura mil gaya, poora mila, pura mila, poore mile, pure mile, poora de diya, pura de diya, sab mil gaya, saara mil gaya, sab de diya, he paid, she paid, they paid, paid in full, paid full, got the money, got money, payment done, payment received, payment ho gaya, payment mil gaya, paid us, paid me, paid the rest, paid the remaining, paid the balance, paid everything, paid the full amount, baaki bhi de diya, baaki bhi de diye, baaki de diya, baaki de diye, baaki bhi mil gaya, baaki mil gaya, baaki ke paise de diye, baaki ke paise bhi de diye, baaki ke paise mil gaye, baaki paise de diye, baki bhi de diya, baki de diya, settled, all settled, settled up, hisaab settled, hisaab clear, hisab clear, clear kar diya",
  "पूरे मिल गए, बाकी भी दे दिया, बाकी भी दे दिए, बाकी दे दिया, बाकी भी मिल गया, बाकी के पैसे दे दिए, बाकी के पैसे भी दे दिए, पूरी मिल गई, सारे मिल गए, पूरा मिल गया, पूरा मिला, पूरे मिले, पूरा दे दिया, सब मिल गया",
);
/** "Gupta ji ne 300 diye": "diye" alone is received only when someone paid ("ne"); "laga diye" is work. */
export const RECEIVED_NE = phrases("diye, diya", "दिए, दिया, दिये");
/** "100 kam kiye", "50 chhod diye": a discount on the bill. */
export const DISCOUNT = phrases(
  "kam kiye, kam kiya, kam liye, kam liya, kam kar diye, kam kar diya, kam kar do, kam kardo, kam karo, kam kar dena, ghata do, ghatao, chhod do, chod do, maaf kar do, maaf karo, maaf kar diye, maaf kar diya, rebate, chhod diye, chhod diya, chod diye, chod diya, discount, ghata diye, ghata diya, maaf kiye, maaf kiya",
  "कम किए, कम किया, कम कर दिए, कम कर दिया, कम कर दो, कम करो, घटा दो, छोड़ दो, माफ़ कर दो, छोड़ दिए, छोड़ दिया, डिस्काउंट, घटा दिए, घटा दिया, माफ़ किए, माफ़ किया",
);
/** How it was paid: dropped from the work text, never part of it. */
export const PAY_MODE = phrases(
  "gpay se, gpay, google pay se, google pay, phonepe se, phonepe, phone pe se, paytm se, paytm, upi se, upi, online, cash mein, cash se, cash, nakad, nakdi",
  "जीपे से, जीपे, फोनपे से, फोनपे, पेटीएम से, पेटीएम, यूपीआई से, यूपीआई, ऑनलाइन, कैश में, कैश से, कैश, नकद, नकदी",
);
export const PENDING = phrases(
  "not paid, not paid yet, unpaid, will pay later, pay later, will pay, he'll pay tomorrow, he'll pay later, he'll pay, he will pay tomorrow, pay tomorrow, kal dega, kal degi, kal denge, abhi nahi mila, abhi nahi mile, abhi baaki hai, baad mein denge, baad mein dega, baad mein degi, baad me denge, baad mein dene, nahi diye, nahi diya, nahi mile, nahi mila, baaki, baki, udhaar, udhar, later, baad mein, baad me, paise kal denge, paisa kal denge, paise denge, paisa denge, payment denge, pending, balance, bakaya, bacha hai, bache hain, outstanding, remaining",
  "कल देगा, कल देंगे, कल देगी, अभी नहीं मिला, अभी नहीं मिले, अभी बाकी है, बाद में, बाद मे, बाद में देंगे, बाद में देगा, बाद में देगी, नहीं दिए, नहीं दिया, नहीं मिले, नहीं मिला, बाकी, उधार, बकाया, बचा है, बचे हैं, ಬಾಕಿ, বাকি, பாக்கி, மீதி",
);
/** "kharcha 600 hua": the expense word counts as a cost only with the verb that says it was spent ("chain set ka
 * kharcha 1800" is what the job will cost the customer). */
export const SPENT_LEAD = phrases("kharcha, kharch", "खर्चा, खर्च");
export const SPENT_TAIL = phrases("hua, hue, hui, laga, lage, aaya", "हुआ, हुए, हुई, लगा, लगे, आया");
/** Pending phrases that say money by themselves, wherever they stand: "he will pay later", "not paid yet". */
export const PENDING_SELF = phrases(
  "not paid, not paid yet, unpaid, will pay later, pay later, will pay, he'll pay tomorrow, he'll pay later, he'll pay, he will pay tomorrow, pay tomorrow, kal dega, kal degi, kal denge, abhi nahi mila, abhi nahi mile, abhi baaki hai, baad mein denge, baad me denge, baad mein dega, baad mein degi, baad mein dene",
  "कल देगा, कल देंगे, कल देगी, अभी नहीं मिला, अभी नहीं मिले, अभी बाकी है, बाद में देंगे, बाद में देगा, बाद में देगी",
);
/** "aadhe mile", "half paid": half of the bill came in. */
export const HALF_PAID = phrases(
  "aadhe mile, aadha mila, aadhe mil gaye, aadha mil gaya, aadhe diye, aadha diya, aadhe de diye, aadhe paise mile, aadhe paise diye, adhe mile, half paid, half received, half payment, paid half, got half, half mila, half mile",
  "आधे मिले, आधा मिला, आधे मिल गए, आधा मिल गया, आधे दिए, आधा दिया",
);
export const PAYMENT_CONTEXT = phrases("paise, paisa, payment, advance, money", "पैसे, पैसा, एडवांस");

export const COMPLETED = phrases(
  "complete, completed, done, is ready, are ready, kaam ho gaya, kaam hua, kaam pura, kaam pura hua, pura hua, kaam khatam, delivery kar di, delivery ho gayi, utha li, utha le gaye, le gaye gaadi, theek kar diya, theek kar di, theek ho gayi, thik kar diya, ban gayi, tayyar hai, taiyar hai, ready hai",
  "काम हो गया, काम हुआ, काम पूरा, काम पूरा हुआ, पूरा हुआ, काम खत्म, डिलीवरी कर दी, ठीक कर दिया, ठीक कर दी, ठीक हो गई, बन गई, तैयार है, ready है, कंप्लीट, ಕೆಲಸ ಮುಗಿದಿದೆ, ಮುಗಿದಿದೆ, কাজ হয়ে গেছে, হয়ে গেছে, வேலை முடிந்தது, முடிந்தது",
);
// Appendix B lists "de di" and "de diya" with the completed words, but only straight after gaadi
// or a vehicle's label. Kept apart so that "bill de di" is not completed in either script.
export const DE_DI = phrases("de di, de diya", "दे दी, दे दिया");
export const GAADI = phrases("gaadi, gadi", "गाड़ी");
export const WAITING_PARTS = phrases(
  "waiting parts, waiting part, parts waiting, waiting for the part, waiting for the parts, part aana baaki hai, part aana baaki, parts aana baaki, part nahi aaya, part aayega, part ka intazaar, order kiya, order kiye, order kar diya, order kar diye, part ka wait, part ke wait, parts ka wait, parts ke wait, waiting for parts, waiting for part, parts ka intezaar, part ka intezaar, parts ka intazaar, mangaya, mangaye, mangayi, mangwaya, mangwaye, mangwayi",
  "part का इंतज़ार, part का इंतजार, part आना बाकी है, part आना बाकी, पार्ट आना बाकी है, पार्ट आना बाकी, order किया, order किए, order किये, order कर दिया, order कर दिए, parts का wait, parts के wait, पार्ट्स का इंतज़ार, पार्ट्स का इंतजार, पार्ट का इंतज़ार, पार्ट का इंतजार, मंगाया, मंगाए, मंगाई, मंगवाया, मंगवाए, मंगवाई, ऑर्डर",
);
export const IN_PROGRESS = phrases(
  "work is still going on, work is going on, still working on it, still working, work in progress, in progress, kaam chalu, kaam chal raha hai, kaam abhi chal raha hai, kaam shuru kar diya, kaam shuru kiya, kaam shuru hai, shuru kar diya, dekh raha hoon, khol diya",
  "काम चालू, काम चल रहा है, काम शुरू कर दिया, काम शुरू किया, शुरू कर दिया, देख रहा हूँ, खोल दिया",
);

// Parts cost (P1 item 10, Appendix B): these words after an amount, or COST_BEFORE straight before one.
/** "labour 500", "mazdoori 500": the speaker's labour, a cost beside a separate bill (parse() decides; "labour charge" and "meri mazdoori" are income). */
export const LABOUR = phrases(
  "labour, labor, mazdoori, majdoori, majduri, majdoor, mazdoor",
  "लेबर, मज़दूरी, मजदूरी, मज़दूर, मजदूर",
);
/** The word before a number that says it is money charged, got or owing: "charged 800", "received 1000". */
export const STATED_BEFORE = phrases(
  "charged, charge, received, got, paid, took, collected, advance",
  "लिया, मिला",
);
// "400 ka naya pankha laga": a part fitted for that much is the parts cost. One word between "naya" and the verb, so
// the part is listed (shortcut: common parts only, add a word when a real sentence misses).
const FITTED_PARTS = [
  "pankha, fan, capacitor, motor, switch, bulb, battery, tyre, tube, wire, regulator, plug, holder, mcb, starter, pump, filter, pad, chain, lock, valve, tap, pipe, meter, socket, board, light, tubelight",
  // electrician and appliance
  "condenser, choke, rccb, elcb, fuse, switch board, switchboard, cable, coil, relay, bearing, winding, pcb, led, led bulb, tube light, inverter battery, stabilizer, stabiliser, thermostat, element, pump seal, impeller, compressor, gas, fan blade, blade, patti",
  // mechanic and two-wheeler
  "brake shoe, brake pad, brake, clutch plate, clutch, chain sprocket, chain set, sprocket, spark plug, oil, engine oil, clutch cable, accelerator cable, cable, headlight, head light, indicator, horn, mirror, silencer, piston, gasket, shocker, shock absorber, radiator, fan belt, belt, self motor, carburettor, carburetor, steering rack",
].join(", ");
// the same in Devanagari: a gendered noun takes its own "nayi/naye" and verb ending, so every ending is listed
const FITTED_PARTS_DEVA =
  "पंखा, फैन, कैपेसिटर, कंडेंसर, मोटर, स्विच, बल्ब, बैटरी, टायर, ट्यूब, वायर, रेगुलेटर, प्लग, होल्डर, एमसीबी, स्टार्टर, पंप, फिल्टर, चेन, लॉक, वाल्व, मीटर, सॉकेट, बोर्ड, लाइट, ट्यूबलाइट, चोक, फ्यूज, कॉइल, रिले, बेयरिंग, बियरिंग, वाइंडिंग, एलईडी, इन्वर्टर बैटरी, स्टेबलाइज़र, स्टेबलाइजर, थर्मोस्टेट, एलिमेंट, पंप सील, इम्पेलर, कंप्रेसर, गैस, ब्रेक शू, ब्रेक पैड, क्लच प्लेट, चेन सेट, स्पार्क प्लग, ऑयल, इंजन ऑयल, क्लच केबल, एक्सीलरेटर केबल, केबल, हेडलाइट, इंडिकेटर, हॉर्न, शीशा, साइलेंसर, पिस्टन, गैसकेट, शॉकर, रेडिएटर, फैन बेल्ट, सेल्फ मोटर, कार्बोरेटर, स्टीयरिंग रैक";
const FITTED = FITTED_PARTS.split(", ")
  .flatMap((x) => [
    `ka naya ${x} laga, ka naya ${x} lagaya, ka naya ${x} aaya, ka new ${x} laga, ka new ${x} lagaya, ki nayi ${x} lagi, ki nayi ${x} lagayi, ke naye ${x} lage, ke naye ${x} lagaye`,
  ])
  .join(", ");
const FITTED_DEVA = FITTED_PARTS_DEVA.split(", ")
  .flatMap((x) => [
    `का नया ${x} लगा, का नया ${x} लगाया, का नया ${x} आया, की नई ${x} लगी, की नई ${x} लगाई, के नए ${x} लगे, के नए ${x} लगाए`,
  ])
  .join(", ");
export const COST_AFTER = phrases(
  `${FITTED}, on parts, on the parts, on it, on that, ka saaman aur laga, ka samaan aur laga, ka saman aur laga, ka saamaan aur laga, ka saman aur aaya, ka samaan aur aaya, ka material laga, ka material aur laga, ka material aaya, ka material aur aaya, ka saamaan laga, ka samaan laga, ka saman laga, ka saamaan aaya, ka samaan aaya, ka maal laga, ka maal aaya, ka part laga, ka parts laga, ka part aaya, ka parts aaya, ke part lage, ke parts lage, ka part, ka parts, ke part, ke parts, ka aaya, ka aya, ki aayi, ki ayi, ke aaye, ke aye, ka laga, ki lagi, ke lage, lagey, mein laga, mein lage, ka liya, kharch hua, kharida, kharidi, kharide, laya, laye, layi, ka laya, ke laye, ki layi, ka mangaya, ke mangaye, ki mangayi, mangaya, mangwaya, mangvaya, bought`,
  `${FITTED_DEVA}, का सामान लगा, का सामान और लगा, का सामान आया, का माल लगा, का माल आया, का part लगा, के parts लगे, का पार्ट लगा, के पार्ट्स लगे, का आया, की आई, की आयी, के आए, के आये, का लगा, की लगी, के लगे, में लगा, में लगे, का लिया, खरीदा, खरीदी, खरीदे, लाया, लाए, लाये, का लाया, के लाए, की लाई, का मंगाया, मंगाया, मंगवाया`,
);
export const COST_BEFORE = phrases(
  "saamaan, samaan, saman, maal, material, materials, parts, part, kharida, kharide, kharidi, laya, laye, layi, mangaya, mangwaya, mangvaya, bought, purchased",
  "सामान, माल, मटीरियल, मैटेरियल, पार्ट्स, पार्ट, पार्टस, खरीदा, खरीदे, खरीदी, लाया, लाए, लाये, मंगाया, मंगवाया",
);
/** "parts cost 300", "parts ka kharcha 300": the job's parts cost is that figure (set, not added). */
export const COST_SET = phrases(
  "parts mein, parts me, part mein, the parts were, parts were, the parts cost, the part cost, material cost, the material cost, material was, parts cost, part cost, spare parts cost, my parts cost, parts ka cost, parts ki cost, parts ka kharcha, parts ka kharch, saamaan ka kharcha, samaan ka kharcha, saamaan ki cost, cost of parts",
  "सामान का खर्चा, सामान का खर्च, सामान की कॉस्ट, पार्ट्स में, parts में",
);
// "mujhe 1500 lage": a bare lage after an amount is what it cost the speaker, but only after "mujhe" ("clutch ka 12000
// laga" is the bill).
export const COST_AFTER_BARE = phrases("lage, laga, lagi", "लगे, लगा, लगी");
// English and Hinglish words that stand just before what something cost the speaker: "it cost me (around) 1500",
// "spent 2000", "kharcha 800". Fillers (around, about) may sit between the phrase and the number.
export const COST_LEAD = phrases(
  "cost me, costed me, costs me, it cost me, it costed me, it cost, spent, i spent",
  "",
);
// What was taken for the job, said after or before its amount: the money is in hand ("I took 3000", "3000 liya").
export const TOOK = phrases(
  "took, i took, taken, collected, i collected, liya, lia, liye, maine liya, maine liye",
  "लिया, लिए, लिये, मैंने लिया, मैंने लिए",
);
// "loss of 500", "500 ka nuksan", "nuksan hua 500": what the speaker lost on the job. It is the cost less what was
// charged, so it is kept apart from the amounts and worked out where the job's bill is known.
export const LOSS_WORDS = phrases(
  "loss, losses, nuksan, nuksaan, nukasan, nukshan",
  "नुकसान, नुक़सान",
);
export const LOSS_FILLER = new Set([
  "of",
  "ka",
  "ki",
  "ke",
  "hua",
  "hui",
  "hai",
  "tha",
  "ho",
  "gaya",
  "is",
  "was",
  "me",
  "mein",
  "a",
  "का",
  "की",
  "के",
  "हुआ",
  "हुई",
  "है",
  "था",
  "हो",
  "गया",
  "में",
]);
export const CURRENCY = phrases(RUPEE_LATIN, RUPEE_DEVA);

// P1 rows the text rules need to cut out (due and assignee phrases) or that the later items use
export const DUE_DAYS = phrases("aaj, kal, parson, parso", "आज, कल, परसों");
export const DUE_EVENING = phrases(
  "shaam tak, subah tak, subah dena hai, shaam ko dena hai, subah milegi",
  "शाम तक, सुबह तक",
);
export const DUE_TAIL = phrases("tak, deni hai, dena hai", "तक, देनी है, देना है");
export const ASSIGNEE = phrases(
  "ko do, ko de do, ko dedo, ko dijiye, ko de dijiye, ko assign karo, ko assign kar do, ko assign kijiye, ko assign kar dijiye",
  "को दो, को दे दो, को देदो, को दीजिए, को दे दीजिए, को assign करो, को assign कर दो, को assign कीजिए",
);
/** The closing "do" of "Deepak ko Fernandes ki Pulsar do". */
export const ASSIGN_GIVE = phrases("de do, dedo, do, dijiye", "दे दो, देदो, दो, दीजिए");
/** "amount 1500 kar do": the bill is set to that number. */
export const SET_TO = phrases(
  "kar do, kardo, karo, kar dena, rakho, likho, kijiye, kar dijiye",
  "कर दो, करो, रखो, लिखो, कीजिए",
);
/** "yeh job mujhe do": the speaker takes the job. */
export const ASSIGN_SELF = phrases(
  "mujhe do, mujhe de do, mujhe dedo, mere naam kar do, mere naam, mere ko do, main lunga, main le lunga, i will take this, ill take this, i take this",
  "मुझे दो, मुझे दे दो, मुझे देदो, मेरे नाम कर दो, मेरे नाम, मेरे को दो",
);
/** "mera aaj ka kaam": the speaker's own open jobs. */
export const MINE_Q = phrases(
  "mera kaam, mera aaj ka kaam, mere kaam, aaj mera kaam, mera aaj ka kaam kya hai, mere jobs, mere job, meri jobs, my work, my jobs, my jobs today, what are my jobs, mera kya baaki hai, mujhe kya karna hai",
  "मेरा काम, मेरा आज का काम, मेरे जॉब, मेरी जॉब",
);
export const YES = phrases("haan, ha, haan ji, ji haan, ji, yes", "हाँ, हां, हाँ जी, जी हाँ, जी");
export const NO = phrases("nahi, nahin, nhi, no, not", "नहीं, नही");
/** The words that turn a clause around. "na" is left out: "kar do na" is a "please". */
export const NEGATIONS = phrases("nahi, nahin, nhi, mat, bina", "नहीं, नही, मत, बिना");
export const POSITION = phrases(
  "pehla, pehli, doosra, doosri, teesra, teesri",
  "पहला, पहली, दूसरा, दूसरी, तीसरा, तीसरी",
);

export const CONNECTORS = phrases(
  "ki, ka, ke, ke ghar, ke yahan, ke liye, wali, wale, mein, ne, ko, se",
  "की, का, के, के घर, के यहाँ, के लिए, के लिये, वाली, वाले, में, मे, ने, को, से",
);
// "Went to Rane ji house, ...": the words that come before a new customer's name.
export const NAME_LEAD = phrases("went to, i went to, visited, i visited");
export const HONORIFICS = phrases("ji, jee, g, sahab, bhai", "जी, साहब, भाई");
/** Things a repair worker fixes: never a customer's name ("fan ka kaam kiya"). */
export const THINGS = phrases(
  "fan, pankha, pankhe, tv, fridge, washing machine, machine, ac, cooler, mixer, geyser, scooter, scooty, bike, car, motor, pump, inverter, chain, brake, clutch, clutch plate, compressor, capacitor, wiring, switch, battery, tyre, tire, pipe, tap, light, tubelight, cooler, heater, iron, oven, phone, mobile, laptop, gaadi, gadi",
  "पंखा, पंखे, फ्रिज, कूलर, मिक्सर, गीज़र, गीजर, स्कूटर, बाइक, कार, मोटर, पंप, इन्वर्टर, चेन, ब्रेक, क्लच, क्लच प्लेट, प्लेट, टीवी, एसी, वॉशिंग मशीन, मशीन, कंप्रेसर, कैपेसिटर, वायरिंग, स्विच, बैटरी, टायर, पाइप, नल, लाइट, गाड़ी",
);
/** Words a speaker opens with before the name ("aaj Khan sahab ke ghar gaya", "um Verma ji ka kaam"). */
export const OPENERS = phrases(
  "aaj, today, um, uh, umm, hmm, achha, acha, haan, haan toh, han, toh, to, so, woh, wo, matlab, arre, dekho, you know, know, like, well, ok, okay, then, phir, fir, and, aur, i, main, maine, at",
  "आज, अच्छा, हाँ, हां, हाँ तो, तो, वो, वह, मतलब, अरे, देखो, फिर, और, मैं, मैंने",
);
export const FINDING_WORDS = phrases(
  "kharab, toota, tooti, ghis, leak, awaaz, trip, band, nahi chal",
  "खराब, टूटा, टूटी, घिस, आवाज़, बंद, बन्द, नहीं चल, लीक, ट्रिप",
);
// "yeh job", "Swift wala job": words that only point at the job are never work (voice-first plan, Phase 1a).
export const LEFTOVER_WORDS = phrases(
  "hai, hain, tha, thi, the, thin, ho, hoon, gaadi, gadi, kaam, yeh, ye, yah, is, isko, iska, iski, iske, job, wala, last, latest, newest, pichla, pichhla, aakhri, add, bhi, extra, lagao, jodo, upar se, haan toh, haan, toh, matlab, woh, wo, arre, ne, aaj, subah, shaam, today, morning, gave, another, again",
  "है, हैं, था, थी, थे, थीं, हो, हूँ, गाड़ी, काम, यह, ये, इस, इसको, इसका, इसकी, इसके, जॉब, वाला, भी, जोड़ो, हाँ तो, तो, मतलब, ने, आज, सुबह, शाम",
);

// Commands that act on a job instead of adding work to it (voice-first plan, Phase 1a). Their words are never work.
export const REMOVE_JOB = phrases(
  "galti se bana, galti se bani, galti se banaya, galti se ban gaya, galti se likha, galti se likh diya, job hata do, job hatao, job delete, delete kar do, delete karo, job cancel, job cancel karo, job cancel kar do, entry hata do, is job ko hata do, job ko hata do, is entry ko hata do, remove this job, delete this job, yeh entry galat hai, entry galat hai, delete, remove, delete job, remove job, this job was a mistake, job was a mistake, cancel this job, job remove, remove karo, remove kar do, job remove karo, job remove kar do, job hata de, job hata dijiye",
  "job हटा दो, job हटाओ, job हटा दीजिए, job हटा दे, job डिलीट, delete कर दो, delete करो, remove कर दो, remove करो, जॉब डिलीट, गलती से बना, गलती से बनी, गलती से बनाया, गलती से बन गया, गलती से लिखा, जॉब हटा दो, जॉब हटाओ, डिलीट कर दो, डिलीट करो, जॉब कैंसल",
);
/** A manager's no to a cost request, in one word ("namanzoor"). A "nahi" beside "manzoor" says the same (parser). */
export const DECLINE = phrases(
  "namanzoor, namanjoor, namanzur, reject, rejected, decline, declined",
  "नामंज़ूर, नामंजूर, रिजेक्ट, रिजेक्टेड",
);
/** Words a command carries that hold no job information: "kar do", "hata do", "please". A command is only a command
 * when nothing but these, its own words and the job's name are left (Phase 1a review). */
export const COMMAND_WORDS = phrases(
  "kar do, kardo, karo, kar dijiye, kar dena, dijiye, hata do, hatao, hata dijiye, theek hai, thik hai, ok, okay, please, plz, shuru karo, kaam shuru karo, shuru kar do, kaam shuru kar do",
  "कर दो, करो, कर दीजिए, दीजिए, हटा दो, हटाओ, हटा दीजिए, ठीक है, ओके, प्लीज, शुरू करो, काम शुरू करो, शुरू कर दो, काम शुरू कर दो",
);
/** A manager's yes to a cost request. "theek hai, kar do" is left out: it is also a worker's "OK, I will". */
export const APPROVE = phrases("manzoor, manjoor, manzur, approve, approved, sanction", "मंज़ूर, मंजूर");
// The three reasons a cost request goes back with (shared REASONS), as said.
export const REASON_REFUSED = phrases(
  "customer ne mana kiya, customer ne mana kar diya, customer mana kar raha, customer nahi maan raha, customer nahi mana, customer refused, mana kar diya, mana kiya",
  "कस्टमर ने मना किया, कस्टमर ने मना कर दिया, मना कर दिया, मना किया",
);
export const REASON_AMOUNT = phrases(
  "amount galat, galat amount, zyada hai, jyada hai, bahut zyada, paise zyada, rate zyada, mehenga hai, wrong amount",
  "अमाउंट गलत, ज़्यादा है, ज्यादा है, बहुत ज़्यादा, महंगा है",
);
export const REASON_NOT_NEEDED = phrases(
  "zaroorat nahi, zarurat nahi, jarurat nahi, nahi chahiye, not needed, mat karo, mat lagao",
  "ज़रूरत नहीं, जरूरत नहीं, नहीं चाहिए, मत करो, मत लगाओ",
);
// A field change: "{name} ki jagah ...", a mobile number with a phone word, a plate with a number word.
export const PLACE_WORDS = phrases("jagah, address, pata", "जगह, पता");
export const PHONE_WORDS = phrases("phone, mobile, number", "फोन, फ़ोन, मोबाइल, नंबर");
export const PLATE_WORDS = phrases("number, plate", "नंबर, प्लेट");
/** "number" beside a plate said in small letters: with it, "ka 05 mn 1234" is a plate and not "of 5 mn 1234". */
export const PLATE_CUE = phrases("number", "नंबर");
// Plan decision 14: with these, "pehle kya hua tha?" names nothing. Appendix B's left-over list has none of them.
export const FILLER_WORDS = phrases("hua, hui, hue, kiya, kiye", "हुआ, हुई, हुए, किया, किए");

/** Joins two priced tasks in one sentence: "TV ke 1000 aur fans ke 500". */
export const AND_WORDS = phrases("aur, and, plus, tatha", "और, तथा");
/** Words around a task's price that are not the task: "lagega", "will cost", "ke liye". */
export const ITEM_NOISE = phrases(
  "pade, pada, padi, tha, thi, the, mera, meri, mere, lagega, lagegi, lagenge, hoga, hogi, honge, padega, padegi, cost, costs, for, will, is, are, it, the, of, rupees, rupaye, rupay, rs, ka, ke, ki, ko, mein, me, then, so, total, ke liye, ka kharcha, kharcha",
  "पड़े, पड़ा, पड़ी, था, थी, थे, मेरा, मेरी, मेरे, लगेगा, लगेगी, लगेंगे, होगा, होगी, होंगे, पड़ेगा, पड़ेगी, का, के, की, को, में, ने, रुपये, रुपए, के लिए, खर्चा",
);

// Kannada, Bengali and Tamil words, in their own script, join the lists above (lexiconIndic.ts).
const addIndic = (name: string, list: Phrase[]) => {
  const have = new Set(list.map((p) => p.join(" ")));
  for (const p of phrases(INDIC_LISTS[name] ?? "")) if (!have.has(p.join(" "))) list.push(p);
};
addIndic("UNDO", UNDO as Phrase[]);
addIndic("NAHI_ALONE", NAHI_ALONE as Phrase[]);
addIndic("OTHER_ONE", OTHER_ONE as Phrase[]);
addIndic("CORRECTION_START", CORRECTION_START as Phrase[]);
addIndic("NEW_JOB", NEW_JOB as Phrase[]);
addIndic("HISTORY", HISTORY as Phrase[]);
addIndic("STATUS_Q", STATUS_Q as Phrase[]);
addIndic("PAST_WORDS", PAST_WORDS as Phrase[]);
addIndic("QUESTION_WORDS", QUESTION_WORDS as Phrase[]);
addIndic("COUNT_WORDS", COUNT_WORDS as Phrase[]);
addIndic("COUNT_WAIT", COUNT_WAIT as Phrase[]);
addIndic("COUNT_OK", COUNT_OK as Phrase[]);
addIndic("COUNT_LATE", COUNT_LATE as Phrase[]);
addIndic("COUNT_BAAKI", COUNT_BAAKI as Phrase[]);
addIndic("COUNT_OPEN", COUNT_OPEN as Phrase[]);
addIndic("PAYMENT_PENDING_Q", PAYMENT_PENDING_Q as Phrase[]);
addIndic("TODAY_Q", TODAY_Q as Phrase[]);
addIndic("EARNED_Q", EARNED_Q as Phrase[]);
addIndic("CONFIRM_ALL", CONFIRM_ALL as Phrase[]);
addIndic("CONFIRM_NAME", CONFIRM_NAME as Phrase[]);
addIndic("MONEY_WORDS", MONEY_WORDS as Phrase[]);
addIndic("NEED_WORDS", NEED_WORDS as Phrase[]);
addIndic("ESTIMATE_WORDS", ESTIMATE_WORDS as Phrase[]);
for (const p of NEED_WORDS)
  if (!ESTIMATE_WORDS.some((q) => q.join(" ") === p.join(" "))) ESTIMATE_WORDS.push(p);
addIndic("TOTAL_WORDS", TOTAL_WORDS as Phrase[]);
addIndic("RECEIVED", RECEIVED as Phrase[]);
addIndic("FULL_PAID", FULL_PAID as Phrase[]);
addIndic("RECEIVED_NE", RECEIVED_NE as Phrase[]);
addIndic("DISCOUNT", DISCOUNT as Phrase[]);
addIndic("PAY_MODE", PAY_MODE as Phrase[]);
addIndic("PENDING", PENDING as Phrase[]);
addIndic("HALF_PAID", HALF_PAID as Phrase[]);
addIndic("PAYMENT_CONTEXT", PAYMENT_CONTEXT as Phrase[]);
addIndic("COMPLETED", COMPLETED as Phrase[]);
addIndic("DE_DI", DE_DI as Phrase[]);
addIndic("GAADI", GAADI as Phrase[]);
addIndic("WAITING_PARTS", WAITING_PARTS as Phrase[]);
addIndic("IN_PROGRESS", IN_PROGRESS as Phrase[]);
addIndic("COST_AFTER", COST_AFTER as Phrase[]);
addIndic("COST_BEFORE", COST_BEFORE as Phrase[]);
addIndic("DUE_DAYS", DUE_DAYS as Phrase[]);
addIndic("DUE_EVENING", DUE_EVENING as Phrase[]);
addIndic("DUE_TAIL", DUE_TAIL as Phrase[]);
addIndic("ASSIGNEE", ASSIGNEE as Phrase[]);
addIndic("ASSIGN_GIVE", ASSIGN_GIVE as Phrase[]);
addIndic("SET_TO", SET_TO as Phrase[]);
addIndic("ASSIGN_SELF", ASSIGN_SELF as Phrase[]);
addIndic("MINE_Q", MINE_Q as Phrase[]);
addIndic("YES", YES as Phrase[]);
addIndic("NO", NO as Phrase[]);
addIndic("NEGATIONS", NEGATIONS as Phrase[]);
addIndic("POSITION", POSITION as Phrase[]);
addIndic("CONNECTORS", CONNECTORS as Phrase[]);
addIndic("HONORIFICS", HONORIFICS as Phrase[]);
addIndic("FINDING_WORDS", FINDING_WORDS as Phrase[]);
addIndic("LEFTOVER_WORDS", LEFTOVER_WORDS as Phrase[]);
addIndic("REMOVE_JOB", REMOVE_JOB as Phrase[]);
addIndic("DECLINE", DECLINE as Phrase[]);
addIndic("COMMAND_WORDS", COMMAND_WORDS as Phrase[]);
addIndic("APPROVE", APPROVE as Phrase[]);
addIndic("REASON_REFUSED", REASON_REFUSED as Phrase[]);
addIndic("REASON_AMOUNT", REASON_AMOUNT as Phrase[]);
addIndic("REASON_NOT_NEEDED", REASON_NOT_NEEDED as Phrase[]);
addIndic("PLACE_WORDS", PLACE_WORDS as Phrase[]);
addIndic("PHONE_WORDS", PHONE_WORDS as Phrase[]);
addIndic("PLATE_WORDS", PLATE_WORDS as Phrase[]);
addIndic("PLATE_CUE", PLATE_CUE as Phrase[]);
addIndic("FILLER_WORDS", FILLER_WORDS as Phrase[]);
addIndic("AND_WORDS", AND_WORDS as Phrase[]);
addIndic("ITEM_NOISE", ITEM_NOISE as Phrase[]);
