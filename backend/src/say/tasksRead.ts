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
  return {
    hi: `खर्च: ${list}, कुल ${money(sum)}।${tail(loss ? "नुकसान" : "मुनाफ़ा", "बिल", "।")}`,
    en: `Cost: ${list}, ${money(sum)} in all.${tail(loss ? "loss" : "profit", "Charged", ".")}`,
    kn: `ಖರ್ಚು: ${list}, ಒಟ್ಟು ${money(sum)}.${tail(loss ? "ನಷ್ಟ" : "ಲಾಭ", "ಬಿಲ್", ".")}`,
    bn: `খরচ: ${list}, মোট ${money(sum)}।${tail(loss ? "ক্ষতি" : "লাভ", "বিল", "।")}`,
    ta: `செலவு: ${list}, மொத்தம் ${money(sum)}.${tail(loss ? "நஷ்டம்" : "லாபம்", "பில்", ".")}`,
  };
}
