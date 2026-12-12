// kn, bn, ta: draft, needs native review.
// Voice with a job open (screen "job", job_id): two small readers for the sentences that must change only that
// job and are easy to misread by the general rules. Both are strict: a sentence with any word outside their
// vocabulary is not theirs and goes on to the general rules. Pure: no database.
//   correction  "nahi 500 nahi 100 hua tha", "not 500 it was 100", "set received to 100"
//   part        "battery 800 cost", "battery ka kharcha 800", "add part battery 800"
import { findNumbers, MAX_AMOUNT, type Tok, tokenize } from "./numbers.ts";

/**
 * "No, it was 1000, not 500" and "not 500, it was 1000" say the new figure outside the "nahi 500 nahi 1000" order the
 * readers know: put them in it. Other text is returned as it came.
 */
export function inNahiOrder(text: string): string {
  const was = String.raw`(?:it\s+was|it\s+is|it['’]?s|its|that\s+was|should\s+be|make\s+it)`;
  const a = new RegExp(
    String.raw`^\s*(?:no|nope)?[\s,.]*${was}\s+(.+?)[\s,.]+not\s+(.+?)[\s.!?]*$`,
    "iu",
  ).exec(text);
  if (a) return `nahi ${a[2]} nahi ${a[1]}`;
  const b = new RegExp(
    String.raw`^\s*(?:no|nope)?[\s,.]*not\s+(.+?)[\s,.]+${was}\s+(.+?)[\s.!?]*$`,
    "iu",
  ).exec(text);
  return b ? `nahi ${b[1]} nahi ${b[2]}` : text;
}

export type About = "amount" | "received" | "cost";

const set = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

/** A change of mind: nahi, not, galat, and their kn, bn, ta words. */
const NEG = set(
  "nahi nahin nhi no not galat ghalat wrong na नहीं नही गलत ना না নাহ নয় ভুল ಇಲ್ಲ ಇಲ್ಲಾ ಅಲ್ಲ ತಪ್ಪು இல்லை இல்ல தவறு தப்பு",
);
/** "set", "change": an absolute figure with no change of mind (the form of a tapped choice). */
const SET = set("set change correct make update सेट बदलो ಬದಲಿಸಿ বদলাও மாற்று");
const FILL = set(
  `ji जी mera mere meri my the was is it that this tha thi the hua hui hue hai hain ho tha था थी थे हुआ हुई हुए है हैं
  to ko को kar karo do de dijiye kardo कर करो दो दे दीजिए ke ka ki के का की me mein में se से bas actually matlab
  rupaye rupay rupees rupee rs ₹ रुपये रुपए and aur और ek
  ಆಗಿತ್ತು ಇತ್ತು ಆಗಿದೆ ಇದೆ ಮಾಡಿ ಮಾಡು ರೂಪಾಯಿ ರೂ ಅಲ್ಲ
  হয়েছিল ছিল হয় আছে করো করুন কর টাকা টাকার
  இருந்தது ஆனது ஆச்சு செய் ரூபாய் ரூ தான்`,
);
const AMOUNT_W = set(
  "amount total bill rate price rakam रकम बिल टोटल कीमत ಮೊತ್ತ ಬಿಲ್ ಒಟ್ಟು অঙ্ক বিল মোট தொகை பில் மொத்தம்",
);
const RECEIVED_W = set(
  `mila mile mil gaya gaye liya liye aaya aaye received receive got paid payment paise paisa advance
  मिला मिले मिल गया गए लिया लिए आया आए पैसे पैसा एडवांस पेमेंट
  ಬಂತು ಬಂದಿದೆ ಸಿಕ್ಕಿತು ಸಿಕ್ಕಿದೆ ಪೇಮೆಂಟ್
  পেয়েছি পেয়েছিলাম পাওয়া পেমেন্ট পেলাম
  வந்தது கிடைத்தது பெற்றேன் பேமெண்ட்`,
);
const COST_W = set(
  `cost costs kharcha kharch kharche lagat spent खर्चा खर्च लागत कॉस्ट कास्ट
  ಖರ್ಚು ಖರ್ಚ খরচ খরচা செலவு`,
);
const PART_W = set("part parts spare पार्ट पार्ट्स ಪಾರ್ಟ್ ಪಾರ್ಟ್ಸ್ পার্ট পার্টস பார்ட் பார்ட்ஸ்");
/** A request for a part (a technician asks the manager for it): the cost-request rules read it, never this. */
const REQUEST = set("chahiye chaiye need needs needed required lagega lagenge चाहिए लगेगा लगेंगे");
const ADD_W = set("add jodo jod joda जोड़ो जोड़ ಸೇರಿಸಿ ಸೇರಿಸು যোগ சேர்");
/** Words that mean the sentence is about the work, a status, or the bill, not one part: it is not a part line. */
const WORKISH = set(
  `badla badli badal badle badal lagaya lagayi lagaye laga lagi lage kiya kiye kar ho gaya gayi theek complete completed
  done replaced fixed changed charge charged liya liye mile mila baaki baki bill total pending paid received estimate
  बदला बदली लगाया किया हो गया ठीक बाकी बिल`,
);

const isNumTok = (nums: { start: number; end: number }[], i: number) =>
  nums.some((n) => i >= n.start && i < n.end);

export type Correction = {
  /** The figure said as wrong, when one was ("nahi 500 nahi 100": 500). */
  old: number | null;
  value: number;
  /** What the words say it is about (amount, received, cost); null when they do not say. */
  about: About | null;
  /** True when no change of mind was said ("set amount to 100"): the figure is the whole of the field, never a fix of one row. */
  set: boolean;
};

const INDIC = /^[\u0980-\u09FF\u0B80-\u0BFF\u0C80-\u0CFF]/;
/** kn, bn, ta words carry endings (ಬಂದಿದೆ, வந்தது): a listed word of 3 or more letters is a stem. */
const stemOf = (w: string, list: Set<string>) =>
  list.has(w) ||
  (INDIC.test(w) && [...list].some((x) => INDIC.test(x) && x.length >= 3 && w.startsWith(x)));

/** A change of figure said about the open job. Null when the sentence is anything else. */
export function readCorrection(text: string): Correction | null {
  const { tokens } = tokenize(inNahiOrder(text));
  const nums = findNumbers(tokens);
  if (nums.length < 1 || nums.length > 2) return null;
  let neg = false;
  let setWord = false;
  const about = new Set<About>();
  for (let i = 0; i < tokens.length; i++) {
    if (isNumTok(nums, i)) continue;
    const w = (tokens[i] as Tok).norm;
    if (NEG.has(w)) neg = true;
    else if (SET.has(w)) setWord = true;
    else if (AMOUNT_W.has(w)) about.add("amount");
    else if (stemOf(w, RECEIVED_W)) about.add("received");
    else if (COST_W.has(w)) about.add("cost");
    else if (PART_W.has(w)) about.add("cost");
    else if (!FILL.has(w)) return null;
  }
  if (!neg && !(setWord && about.size > 0)) return null;
  // "set received to 100" holds one figure; "nahi 500 nahi 100": the first is the old, the last the new
  if (nums.length === 2 && !neg) return null;
  const last = nums[nums.length - 1];
  const first = nums[0];
  if (!last || !first) return null;
  if (about.size > 1) return null;
  const value = last.value;
  if (value < 1 || value > MAX_AMOUNT) return null;
  const old = nums.length === 2 ? first.value : null;
  return { old, value, about: [...about][0] ?? null, set: !neg };
}

/** "kar do": the "do" is the word, not the number 2. */
const numsOf = (tokens: Tok[]) =>
  findNumbers(tokens).filter(
    (n) =>
      !(
        n.end - n.start === 1 &&
        /^(do|दो)$/.test(tokens[n.start]?.norm ?? "") &&
        MAKE.has(tokens[n.start - 1]?.norm ?? "")
      ),
  );

/** Words that put a figure on top of the bill: "2000 aur lagao", "500 upar se". */
const ADDISH = set(
  "aur और more extra also bhi भी add jodo jod joda जोड़ो जोड़ plus upar ऊपर zyada ज़्यादा ज्यादा",
);
/** Words of setting a figure: "amount 2000 kar do", "make it 2000", "2000 hona chahiye". */
const SETV = set(
  `kar karo kardo kijiye rakho likho badal badlo update change set make should be hona hone chahiye
  करो रखो लिखो बदल बदलो होना चाहिए`,
);
const BADAL = set("badal badlo बदल बदलो");

export type SetFigure = { about: "amount" | "cost"; value: number };

/**
 * One figure set on the open job, never added: "amount 2000", "bill 2000 kar do", "2000 kar do", "cost 800 kar do",
 * "parts 800 hai". The bill by a bill word or a verb of setting alone, the parts cost by a cost or parts word. Strict:
 * any word of adding, receiving, asking or a change of mind, or any other word, and it is not this reader's.
 */
export function readSetFigure(text: string): SetFigure | null {
  const { tokens } = tokenize(text);
  const nums = numsOf(tokens);
  const num = nums[0];
  if (nums.length !== 1 || !num || num.value < 1 || num.value > MAX_AMOUNT) return null;
  const nouns = new Set<"amount" | "cost">();
  let verb = false;
  let badal = false;
  for (let i = 0; i < tokens.length; i++) {
    if (isNumTok(nums, i)) continue;
    const w = (tokens[i] as Tok).norm;
    if (ADDISH.has(w) || NEG.has(w) || stemOf(w, RECEIVED_W)) return null;
    if (REQUEST.has(w)) {
      if (!/^(hona|hone|होना)$/.test(tokens[i - 1]?.norm ?? "")) return null;
      verb = true;
    } else if (AMOUNT_W.has(w)) nouns.add("amount");
    else if (COST_W.has(w) || PART_W.has(w)) nouns.add("cost");
    else if (SETV.has(w)) {
      verb = true;
      if (BADAL.has(w)) badal = true;
    } else if (!FILL.has(w)) return null;
  }
  if (nouns.size > 1 || (badal && nouns.size === 0)) return null;
  const noun = [...nouns][0];
  if (!noun && !verb) return null;
  return { about: noun ?? "amount", value: num.value };
}

/** A number and nothing else ("2000", "2000 rupaye"): neither set nor added, so the speaker is asked. */
export function readBare(text: string): number | null {
  const { tokens } = tokenize(text);
  const nums = findNumbers(tokens);
  const num = nums[0];
  if (nums.length !== 1 || !num || num.value < 1 || num.value > MAX_AMOUNT) return null;
  const money = set("rupaye rupay rupees rupee rs ₹ रुपये रुपए");
  return tokens.every((t, i) => isNumTok(nums, i) || money.has(t.norm)) ? num.value : null;
}

export type PartLine = { description: string; amount: number };

/** One part with its cost said about the open job: "battery 800 cost". Null when the sentence is anything else. */
export function readPart(text: string): PartLine | null {
  const { tokens } = tokenize(text);
  const nums = findNumbers(tokens);
  if (nums.length !== 1) return null;
  const num = nums[0];
  if (!num || num.value < 1 || num.value > MAX_AMOUNT) return null;
  let cost = false;
  let part = false;
  let add = false;
  const rest: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (isNumTok(nums, i)) continue;
    const t = tokens[i] as Tok;
    const w = t.norm;
    if (NEG.has(w) || stemOf(w, RECEIVED_W) || AMOUNT_W.has(w) || SET.has(w) || REQUEST.has(w))
      return null;
    if (COST_W.has(w)) cost = true;
    else if (PART_W.has(w)) part = true;
    else if (ADD_W.has(w)) add = true;
    else if (FILL.has(w)) continue;
    else if (WORKISH.has(w)) return null;
    else rest.push(t.text);
  }
  if (!(cost || part || add)) return null;
  // "add 800" or "parts cost 800" name no part: that is the whole parts cost, the general rules' sentence
  if (rest.length === 0 || rest.length > 3) return null;
  if (add && !cost && !part && rest.length === 0) return null;
  return { description: rest.join(" "), amount: num.value };
}

/** A change from one figure to another: "700 ki jagah 800", "instead of 700 I got 800", "from 700 to 800". */
export type FromTo = { old: number; value: number; about: About | null };

/** "Instead of": the English word says the old figure after it ("800 instead of 700"), the others before. */
const INSTEAD = set("instead insted इंस्टेड इन्स्टेड इंस्टीड");
const JAGAH = set("jagah jaga jageh जगह ಬದಲು ಬದಲಾಗಿ ಬದಲಿಗೆ বদলে পরিবর্তে பதிலாக");
/** "from", "se", "ಇಂದ": a change only with a verb of setting, since "1000 me se 700 mile" is no change. */
const FROM = set("se से ರಿಂದ ಇಂದ থেকে லிருந்து இருந்து");
const MAKE = set(
  `kar karo kardo kiya kijiye करो कर किया कीजिए badlo badal badla बदलो बदल बदला change update updated hua ho हुआ हो
  ಮಾಡಿ ಮಾಡು ಬದಲಿಸಿ ಆಯಿತು করো করুন বদলাও হয়েছে மாற்று ஆக்கு ஆனது ஆக`,
);
const WAS = set("was tha thi था थी pehle pahle पहले ಹಿಂದೆ ಇತ್ತು আগে ছিল முன்பு இருந்தது");
const NOW = set("now ab अब ಈಗ এখন இப்போ இப்போது");
/** "got" as the Hindi recogniser writes it («ई गो 800»), and the Tamil "took": money received, in a change only. */
const GOT = set("got गो गॉट गोट வாங்கின வாங்கினேன்");
/** Words that say "the amount" with no field: they do not pick the bill. */
const GENERIC = set("amount rakam रकम ಮೊತ್ತ অঙ্ক தொகை");

/** The other words a spoken change may hold: "I", "for this job", "updated", "to". */
const SAID = set(
  "i me mujhe maine मुझे मैंने ई for this job of to updated फॉर फ़ॉर थिस जॉब ऑफ ऑफ़ टू from फ्रॉम",
);
/** "aur", "more": a second payment, never a change of the first. */
const MORE = set("aur और more extra also bhi भी");

/**
 * A figure changed from one value to another. "Instead of" and "ki jagah" right beside their number are a change
 * whatever else the speech service heard («इंस्टेड ऑफ 700 फॉर थिस जॉब ई गो 800»). The other forms ("700 nahi 800",
 * "from 700 to 800", "700 se 800 kar do", "pehle 700 tha ab 800") are common words, so every word of them must be
 * known, and one field at most is said. What the change is about is the field said, else whichever of the job's figures
 * the old one is. Null when the sentence is no such change.
 */
export function readFromTo(text: string): FromTo | null {
  const { tokens } = tokenize(inNahiOrder(text));
  const w = tokens.map((t) => t.norm);
  const nums = numsOf(tokens);
  if (nums.length !== 2) return null;
  const [a, b] = nums as [(typeof nums)[0], (typeof nums)[0]];
  const at = (s: Set<string>, from: number, to: number) =>
    w.some((x, i) => i >= from && i < to && s.has(x));
  const between = (s: Set<string>) => at(s, a.end, b.start);
  const about = new Set<About>();
  let known = true;
  for (let i = 0; i < w.length; i++) {
    const x = w[i] as string;
    if (isNumTok(nums, i)) continue;
    if (MORE.has(x)) return null;
    if (AMOUNT_W.has(x) && !GENERIC.has(x)) about.add("amount");
    else if (stemOf(x, RECEIVED_W) || GOT.has(x)) about.add("received");
    else if (COST_W.has(x) || PART_W.has(x)) about.add("cost");
    else if (
      ![FILL, NEG, SET, GENERIC, SAID, INSTEAD, JAGAH, FROM, MAKE, WAS, NOW].some((l) => l.has(x))
    )
      known = false;
  }
  let pair: [number, number] | null = null;
  // beside its number: "instead of 700 ... 800", "800 instead of 700", "700 ki jagah 800"
  if (at(INSTEAD, a.start - 2, a.start)) pair = [a.value, b.value];
  else if (at(INSTEAD, Math.max(a.end, b.start - 2), b.start)) pair = [b.value, a.value];
  else if (at(JAGAH, a.end, Math.min(a.end + 2, b.start))) pair = [a.value, b.value];
  else if (known && about.size <= 1) {
    const change =
      at(NEG, 0, b.start) ||
      (between(FROM) && at(MAKE, b.end, w.length)) ||
      (w.includes("from") && between(set("to"))) ||
      (at(WAS, 0, b.start) && between(NOW));
    if (change) pair = [a.value, b.value];
  }
  if (!pair) return null;
  const [old, value] = pair;
  if (old === value || value < 1 || value > MAX_AMOUNT) return null;
  // two fields said: the figures decide
  return { old, value, about: about.size === 1 ? ([...about][0] as About) : null };
}
