// Money said aloud by the device's own voice: "₹500", "Rs 500", "Rs. 1,500", "INR 500", "500 Rs" are read "500 rupees"
// (Hindi "500 rupaye", or "500 रुपये" in a Devanagari line), never the letters "R S". Same rules as the server's
// spokenMoney (backend/src/tts.ts); the screen keeps its ₹.
const MONEY_WORD = {
  en: { one: "rupee", many: "rupees", to: "to", minus: "minus" },
  hi: { one: "rupaya", many: "rupaye", to: "se", minus: "minus" },
  kn: { one: "ರೂಪಾಯಿ", many: "ರೂಪಾಯಿ", to: "ರಿಂದ", minus: "ಮೈನಸ್" },
  bn: { one: "টাকা", many: "টাকা", to: "থেকে", minus: "মাইনাস" },
  ta: { one: "ரூபாய்", many: "ரூபாய்", to: "முதல்", minus: "மைனஸ்" },
};
const HI_DEVA = { one: "रुपया", many: "रुपये", to: "से", minus: "माइनस" };
const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const SIGN = "[-−]";
const DASH = String.raw`\s?[-–—]\s?`;
const CODE = String.raw`(?<![\p{L}\p{N}])(?:rs|inr)(?![\p{L}])`;
const SAID = String.raw`(?:\s*(?:rupees?|rupaye|rupaya|rupay|rupiya|रुपये|रुपए|रुपया|ರೂಪಾಯಿ|টাকা|ரூபாய்)(?![\p{L}\p{M}]))?`;
const BEFORE = new RegExp(
  `(${SIGN})?(?:₹|${CODE}\\.?)\\s?(${SIGN})?(${NUM})(?:${DASH}(?:(?:₹|${CODE}\\.?)\\s?)?(${NUM}))?${SAID}`,
  "giu",
);
const AFTER = new RegExp(
  `(${SIGN})?(?<![\\d,.])(${NUM})(?:${DASH}(${NUM}))?\\s?(?:₹|${CODE})`,
  "giu",
);

/** The line as a voice should say it: every money figure with its money word in the line's language. */
export function spokenMoney(text, lang) {
  const w =
    lang === "hi" && /\p{Script=Devanagari}/u.test(text)
      ? HI_DEVA
      : (MONEY_WORD[lang] ?? MONEY_WORD.en);
  const say = (neg, a, b) => {
    const [x, y] = [a, b].map((n) => n?.replace(/,/g, ""));
    const figure = y ? `${x} ${w.to} ${y}` : x;
    return `${neg ? `${w.minus} ` : ""}${figure} ${!y && x === "1" ? w.one : w.many}`;
  };
  return String(text)
    .replace(BEFORE, (_m, s1, s2, a, b) => say(!!(s1 || s2), a, b))
    .replace(AFTER, (_m, s, a, b) => say(!!s, a, b));
}
