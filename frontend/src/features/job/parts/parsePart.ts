export type ParsedPart = { ok: true; description: string; amount: number } | { ok: false };

const MAX = 999_999_999;
const num = (s: string) => Number(s.replace(/,/g, ""));

/**
 * "Capacitor, 150" -> 150. "Capacitor 2 x 150" -> 300, the description keeps "2 x 150" (the schema has no quantity).
 * shortcut: one "x" form only, no units ("2 kg x 40"); add a pattern if tradespeople say it.
 */
export function parsePart(input: string): ParsedPart {
  // Heard text: Devanagari digits, a full stop or danda at the end, "rupees" after the amount.
  const text = input
    .trim()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[.।]+$/, "")
    .replace(/(\d)\s*(?:₹|rs|rupees?|रुपये|रुपए)$/i, "$1");
  const qty = text.match(/^(.+?)[,\s]+(\d+)\s*[x×]\s*(?:₹|rs\.?)?\s*(\d[\d,]*)$/i);
  const single = text.match(/^(.+?)[,\s]+(?:₹|rs\.?)?\s*(\d[\d,]*)$/i);
  const description = qty ? `${qty[1].trim()} ${qty[2]} x ${qty[3]}` : single?.[1].trim();
  const amount = qty ? Number(qty[2]) * num(qty[3]) : single ? num(single[2]) : 0;
  // A dangling "x" (or into, times, by, *) after a number ("Wire 2.5 x 100", "Cable 2 kg x 40") would save the wrong cost: reject it.
  if (
    !description ||
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > MAX ||
    [...description].length > 80 ||
    (!qty && /\d\S*(\s+\S+)?\s+(?:[x×*]|into|times|by|गुणा|गुना)$/i.test(description))
  )
    return { ok: false };
  return { ok: true, description, amount };
}
