// "sorry not 400 500", "no not 400, 500", "नॉट 400 इट इज 500": a correction said as two bare amounts, the wrong one
// then the right one. The rules already read "nahi nahi 400 nahi 500", so that is what it becomes. Only a sentence
// made of nothing but a no-word, filler and exactly two amounts is touched: "nahi, parts 300 bill 500" is not.
const NO = /^(?:sorry|no|not|nahi|nahin|nai|nhi|नहीं|नही|नो|नॉट|नाट|सॉरी|सारी)$/u;
const FILLER = /^(?:it|is|its|it's|was|hai|tha|but|rupees|rupaye|rs|है|था|इट|इज|इज़|रुपये|रुपए)$/u;
const AMOUNT = /^₹?(\d[\d,]*)$/u;

export function notThis(text: string): string {
  const words = text
    .toLowerCase()
    .split(/[\s,.!?;:।]+/u)
    .filter(Boolean);
  const amounts = words.flatMap((w) => AMOUNT.exec(w)?.[1]?.replace(/,/g, "") ?? []);
  const rest = words.filter((w) => !AMOUNT.test(w));
  // The no-word comes before the wrong amount and nothing denies the second: "No, it was 1000, not 500" keeps 1000.
  const first = words.findIndex((w) => AMOUNT.test(w));
  const noBefore = words.slice(0, first).some((w) => NO.test(w));
  const noAfter = words.slice(first + 1).some((w) => NO.test(w));
  if (amounts.length !== 2 || !noBefore || noAfter) return text;
  if (!rest.every((w) => NO.test(w) || FILLER.test(w))) return text;
  return `nahi nahi ${amounts[0]} nahi ${amounts[1]}`;
}
