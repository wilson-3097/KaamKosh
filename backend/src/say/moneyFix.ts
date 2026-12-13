// A named customer's bare money sentence about a job they already have ("Rane ji ka amount 2000", "ka 500 aur jod
// do", "parts 400 the", "ka payment 2000 aa gaya"): is it a new bill, a fix of the old bill, more on the old bill, a
// parts cost, or a payment? Read from the words alone, never guessed: a set word and an add word together, or neither,
// is "ask". Any word that is not a money cue or the name (the work said, "wiring ki") means new work: null.
// shortcut: digits only (number words are made digits before this runs, moneyWords.ts); more than one bill figure
// left after the retracted ones gives null (the old reading stands). Upgrade when the parser reads "X nahi Y" itself.
import { devaEnglish } from "./devaEnglish.ts";
import { moneyWords } from "./moneyWords.ts";
import { normHeard } from "./parser.ts";

export type Mode = "set" | "add";
export type MoneyFix =
  | { kind: "pay" }
  | {
      kind: "fix";
      bill: { value: number; mode: Mode | "ask" } | null;
      cost: { value: number; mode: Mode } | null;
    };

const w = (s: string): Set<string> => new Set(s.split(/\s+/).filter(Boolean));
const NEG = w("nahi nahin nhi not galat wrong no नहीं गलत");
const CURRENCY = w("rs rupaye rupees rupee रुपये रुपए ₹");
const COSTW = w("parts part saman samaan cost kharcha kharch spare पार्ट्स पार्ट सामान कॉस्ट खर्चा खर्च");
const BILLN = w("amount total bill kul rate बिल अमाउंट टोटल कुल रेट");
const ADD_STRONG = w(
  "jod jodo jodna jodein jodiye jodiyega badha badhao badhana badhado extra add plus more जोड़ जोड़ो जोड़ना जोड़ें जोड़िए बढ़ा बढ़ाओ एक्स्ट्रा ऐड प्लस",
);
const ADD_WEAK = w("aur bhi और भी laga lagao lagana lagado लगा लगाओ");
const SET_HARD = w("rakho rakhna likho likhna set change chahiye सेट चेंज रखो लिखो चाहिए");
// "bill badal ke 9000 ho gaya", "naya bill 9000", "bill changed to 9000": the bill itself changed, so it is set
const CHANGED = w(
  "badal badla badli badle badal changed change naya naye nayi बदल बदला बदली बदले नया नए नई",
);
const SET_VERB = w("kardo karo karna करदो करो करना");
const SET_SOFT = w("hai tha thi the hue hua hui banao bana है था थी थे हुए हुआ हुई बनाओ");
const RECV = w(
  "mile mila mili mil gaya gaye gayi aaya aaye aa diye diya liye liya lia paid received मिले मिला मिल गया गए गई आया आए आ दिए दिया लिए लिया",
);
const FILLER = w(
  "ab ho ka ke ki ko se ne mein me par pe upar yahan wahan wala wale de ji sahab bhai hisaab paisa paise payment kaam job kar do dena dijiye den hona isme usme woh wo yeh ye it is was baaki baki bacha remaining pending due advance poora pura puri sab saara to ek कर दो देना दीजिए का के की को से ने में पर ऊपर यहाँ यहां वाला वाले जी हिसाब पैसा पैसे पेमेंट काम जॉब बाकी बचा पूरा सब सारा वो यह अब हो",
);
// "purana paisa", "paid another 1500", "towards the old bill", "cleared the full balance": a payment on the old bill
const OLD_BILL = w("purana puraana purane old towards another the full balance पुराना पुराने");
const CLEARED = w("cleared settled clear");
const VOCAB = new Set([
  ...OLD_BILL,
  ...CLEARED,
  ...NEG,
  ...CURRENCY,
  ...COSTW,
  ...BILLN,
  ...ADD_STRONG,
  ...ADD_WEAK,
  ...SET_HARD,
  ...CHANGED,
  ...SET_VERB,
  ...SET_SOFT,
  ...RECV,
  ...FILLER,
]);
const COST_GLUE = w("ka ke ki mein me ko was is का के की में को");
const NUM = /^\d[\d,]*$/;

/** The words of a sentence in order, figures as "#" with their value on the side. */
function words(text: string): { t: string[]; n: Map<number, number> } {
  const found =
    normHeard(moneyWords(devaEnglish(text)))
      .normalize("NFC")
      .toLowerCase()
      // "2400 mein se 1000 mil gaye": the bill said before "mein se" is not a figure of this sentence
      .replace(/\d[\d,]*\s+(?:mein|me|में)\s+(?:se|से)\s+(?=\d)/giu, "")
      .match(/\d[\d,]*|[\p{L}\p{M}]+|₹/gu) ?? [];
  const t: string[] = [];
  const n = new Map<number, number>();
  for (const x of found) {
    if (NUM.test(x)) {
      n.set(t.length, Number(x.replace(/,/g, "")));
      t.push("#");
    } else t.push(x);
  }
  return { t, n };
}

export function readMoneyFix(text: string, names: (string | null)[]): MoneyFix | null {
  const { t, n } = words(text);
  const name = new Set(names.flatMap((x) => words(x ?? "").t));
  if (t.some((x, i) => x !== "#" && !VOCAB.has(x) && !name.has(x) && !n.has(i))) return null; // new work
  const at = [...n.keys()];
  const nextWord = (i: number) => {
    let j = i + 1;
    while (CURRENCY.has(t[j] ?? "")) j++;
    return j;
  };
  const retracted = new Set<number>();
  for (const [k, i] of at.entries()) {
    const after = t[nextWord(i)] ?? "";
    if (NEG.has(after) || (NEG.has(t[i - 1] ?? "") && t[nextWord(i)] === "#" && k < at.length - 1))
      retracted.add(i);
  }
  // a figure's role: a cost when a cost word is just before it, or just after it with no later figure
  const cost = new Set<number>();
  for (const i of at) {
    let j = i - 1;
    let found = false;
    while (j >= 0 && i - j <= 4 && (COST_GLUE.has(t[j] as string) || COSTW.has(t[j] as string))) {
      if (COSTW.has(t[j] as string)) found = true;
      j--;
    }
    let k = nextWord(i);
    while (COST_GLUE.has(t[k] ?? "")) k++;
    if (!found && COSTW.has(t[k] ?? "") && !at.some((x) => x > i)) found = true;
    // "parts 400 nahi 800 the": the figure after a retracted cost is the cost's
    const before = at.filter((x) => x < i).at(-1);
    if (
      !found &&
      before !== undefined &&
      retracted.has(before) &&
      cost.has(before) &&
      t.slice(before + 1, i).every((x) => NEG.has(x) || FILLER.has(x) || CURRENCY.has(x))
    )
      found = true;
    if (found) cost.add(i);
  }
  const live = at.filter((i) => !retracted.has(i));
  const bills = live.filter((i) => !cost.has(i));
  const costs = live.filter((i) => cost.has(i));
  if (bills.length > 1 || costs.length > 1) return null;
  const has = (s: Set<string>) => t.some((x) => s.has(x));
  const padded = ` ${t.join(" ")} `;
  const kar = / kar (?:do|dena|dijiye|den) | कर (?:दो|देना|दीजिए|दीजिये) /.test(padded);
  const addStrong = has(ADD_STRONG) || padded.includes(" upar se ") || padded.includes(" ऊपर से ");
  const addWeak = has(ADD_WEAK);
  // a sentence that opens with "nahi" corrects the figure said before it ("nahi nahi 900 liye, 300 parts ke the")
  const setHard =
    retracted.size > 0 ||
    has(SET_HARD) ||
    t.some((x, i) => CHANGED.has(x) && [-2, -1, 1, 2].some((d) => BILLN.has(t[i + d] ?? ""))) ||
    NEG.has(t[0] ?? "");
  // a lone figure before a retracted one is the old bill ("7500 nahi 2000"): never read as received
  // "Rane ji ka kaam ho gaya, paisa baaki hai": a status or pending sentence with no figure is not a receipt
  if (
    at.length === 0 &&
    /\b(?:ho gaya|ho gayi|ho gaye|khatam|complete|completed|baaki|baki|udhaar|pending)\b|हो गया|हो गई|खत्म|बाकी|उधार/.test(
      padded,
    )
  )
    return null;
  if (!setHard && !addStrong && has(RECV) && !has(COSTW)) return { kind: "pay" };
  const billAt = bills[0];
  const costAt = costs[0];
  if (billAt === undefined && costAt === undefined)
    return at.length === 0 && has(CLEARED) ? { kind: "pay" } : null;
  const noun = billAt !== undefined && [1, 2, 3].some((d) => BILLN.has(t[billAt - d] ?? ""));
  const setSoft =
    noun ||
    (billAt !== undefined && SET_SOFT.has(t[nextWord(billAt)] ?? "")) ||
    has(new Set(["banao", "bana", "बनाओ"]));
  const setVerb = kar || has(SET_VERB);
  let mode: Mode | "ask";
  if ((addStrong || addWeak) && setHard) mode = "ask";
  else if (addStrong) mode = "add";
  else if (setHard) mode = "set";
  else if (addWeak) mode = "ask";
  else mode = setVerb || setSoft ? "set" : "ask";
  const costMode: Mode = addStrong || addWeak ? "add" : "set";
  const bill = billAt === undefined ? null : { value: n.get(billAt) as number, mode };
  const c = costAt === undefined ? null : { value: n.get(costAt) as number, mode: costMode };
  // a bill to ask about beside a cost: the old reading stands
  if (bill?.mode === "ask" && c) return null;
  return { kind: "fix", bill, cost: c };
}
