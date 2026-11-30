// kn, bn, ta, mr, te: draft, needs native review.
// The trades a shop can have (design 7, `shop.trade`), with their labels for the sign-up picker and the passport.
import type { Line } from "./strings.ts";

export const TRADES = [
  {
    id: "vehicle",
    label: {
      hi: "गाड़ी मैकेनिक",
      en: "Vehicle technician",
      kn: "ವಾಹನ ಮೆಕ್ಯಾನಿಕ್",
      bn: "গাড়ির মেকানিক",
      ta: "வாகன மெக்கானிக்",
      mr: "गाडी मेकॅनिक",
      te: "వాహన మెకానిక్",
    },
  },
  {
    id: "electrician",
    label: {
      hi: "इलेक्ट्रीशियन",
      en: "Electrician",
      kn: "ಎಲೆಕ್ಟ್ರಿಷಿಯನ್",
      bn: "ইলেকট্রিশিয়ান",
      ta: "எலக்ட்ரீஷியன்",
      mr: "इलेक्ट्रिशियन",
      te: "ఎలక్ట్రీషియన్",
    },
  },
  {
    id: "general",
    label: {
      hi: "दूसरा काम",
      en: "Other work",
      kn: "ಬೇರೆ ಕೆಲಸ",
      bn: "অন্য কাজ",
      ta: "வேறு வேலை",
      mr: "इतर काम",
      te: "ఇతర పని",
    },
  },
] as const satisfies readonly { id: string; label: Line }[];

export type Trade = (typeof TRADES)[number]["id"];
