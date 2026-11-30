// Several tasks with their costs said in one sentence, read back for the owner: "Cost: fan ₹500, TV ₹1,000, ₹1,500 in
// all. Charged ₹2,000, profit ₹500." The task names stay as said (Latin or Devanagari), as a name does in any reply.
import type { Line } from "@kaamkosh/shared/strings";
import { grouped } from "../display.ts";

/** `total` is the job's bill, null when none was said (then only the costs are read). */
export function tasksRead(
  costs: { description: string; amount: number }[],
  total: number | null,
): Line {
  const sum = costs.reduce((n, c) => n + c.amount, 0);
  const list = costs.map((c) => `${c.description} ₹${grouped(c.amount)}`).join(", ");
  const margin = total === null ? null : total - sum;
  const money = (n: number) => `₹${grouped(Math.abs(n))}`;
  const loss = margin !== null && margin < 0;
  const tail = (word: string, bill: string, result: string) =>
    margin === null ? "" : ` ${bill} ${money(total ?? 0)}, ${word} ${money(margin)}${result}`;
  // a cost more than double the bill is more often a mis-heard number than a real loss: the speaker is asked to look
  const big = loss && total !== null && sum >= 2 * total;
  const ask = {
    hi: ' रकम ठीक है? ग़लत हो तो "नहीं" बोलिए।',
    en: ' Are the amounts right? Say "nahi" if not.',
    kn: ' ಮೊತ್ತಗಳು ಸರಿಯೇ? ತಪ್ಪಿದ್ದರೆ "ನಹೀ" ಹೇಳಿ.',
    bn: ' অঙ্কগুলো ঠিক? ভুল হলে "নাহি" বলুন।',
    ta: ' தொகைகள் சரியா? தவறென்றால் "நஹி" சொல்லுங்கள்.',
    mr: ' रकमा बरोबर आहेत का? चुकीच्या असल्यास "नाही" म्हणा.',
    te: ' మొత్తాలు సరైనవేనా? తప్పు అయితే "కాదు" అని చెప్పండి.',
  };
  const note = (l: keyof typeof ask) => (big ? ask[l] : "");
  return {
    hi: `खर्च: ${list}, कुल ${money(sum)}।${tail(loss ? "नुकसान" : "मुनाफ़ा", "बिल", "।")}${note("hi")}`,
    en: `Cost: ${list}, ${money(sum)} in all.${tail(loss ? "loss" : "profit", "Charged", ".")}${note("en")}`,
    kn: `ಖರ್ಚು: ${list}, ಒಟ್ಟು ${money(sum)}.${tail(loss ? "ನಷ್ಟ" : "ಲಾಭ", "ಬಿಲ್", ".")}${note("kn")}`,
    bn: `খরচ: ${list}, মোট ${money(sum)}।${tail(loss ? "ক্ষতি" : "লাভ", "বিল", "।")}${note("bn")}`,
    ta: `செலவு: ${list}, மொத்தம் ${money(sum)}.${tail(loss ? "நஷ்டம்" : "லாபம்", "பில்", ".")}${note("ta")}`,
    mr: `खर्च: ${list}, एकूण ${money(sum)}.${tail(loss ? "तोटा" : "नफा", "बिल", ".")}${note("mr")}`,
    te: `ఖర్చు: ${list}, మొత్తం ${money(sum)}.${tail(loss ? "నష్టం" : "లాభం", "బిల్", ".")}${note("te")}`,
  };
}
