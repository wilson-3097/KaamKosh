// Does an amount look wrong before it is saved? A pure check on the bill, the parts cost and the shop's usual. The severe
// kinds ("ask") stop the save and ask "is that right?" (the question card of moneyGuard.askOutcome); the mild ones ("warn")
// are only a line on the receipt after the save. Money received above the bill is NOT here: guardMoney already asks that
// (received_over_bill); a payment of any size up to the bill is never flagged.
import type { Line } from "@kaamkosh/shared/strings";
import type { Card } from "@kaamkosh/shared/types";
import { grouped } from "../display.ts";

/** Ask when the bill is at least this many times the cost ... */
export const SENSE_HIGH_RATIO = 40;
/** ... and exceeds it by at least this many rupees. */
export const SENSE_HIGH_EXTRA = 10_000;
/** Warn (after the save) from this ratio up to SENSE_HIGH_RATIO, with CHECK_HIGH_EXTRA (moneyGuard.ts). */
export const SENSE_SOFT_RATIO = 8;
/** Ask when the bill is below this share of the cost. */
export const SENSE_LOSS_SHARE = 0.5;
/** Ask when a bill with no cost said is this large (a slipped zero: ₹1,00,000). */
export const SENSE_HUGE_BILL = 100_000;
/** Ask when a charge (not a payment) with no cost said is below this. */
export const SENSE_TINY_BILL = 20;
/** Ask when small work (a bulb, a switch, a fan) is billed this much or more with no cost said and no history. */
export const SENSE_SMALL_WORK_MAX = 20_000;
// work that never costs a shop's customer tens of thousands: a slipped zero or a misheard number
const SMALL_WORK =
  /(?<![\p{L}])(?:bulb|switch|switches|socket|plug|holder|tubelight|tube light|led|light|fan|pankha|pankhe|mcb|fuse|wire|wiring|tap|nal|washer|regulator|choke)(?![\p{L}])|बल्ब|स्विच|सॉकेट|प्लग|होल्डर|ट्यूबलाइट|लाइट|पंखा|पंखे|फ्यूज़|फ्यूज|तार|नल|रेगुलेटर/iu;
/** Warn when the bill is more than this many times, or less than 1/this of, the shop's usual for that work. */
export const SENSE_USUAL_FACTOR = 5;

export type Sense = {
  kind:
    | "bill_below_paid"
    | "bill_high"
    | "bill_low"
    | "bill_huge"
    | "bill_small_work"
    | "bill_tiny"
    | "off_usual";
  severity: "ask" | "warn";
  line: Line;
  /** A code-side reason, for logs and tests. */
  why: string;
};

const rs = (n: number) => `₹${grouped(n)}`;
const all = (f: (l: keyof Line) => string): Line => ({
  en: f("en"),
  hi: f("hi"),
  kn: f("kn"),
  bn: f("bn"),
  ta: f("ta"),
});

/** `charge` is false for a payment (money taken, never the bill's size). kn, bn, ta are drafts for a native speaker. */
export function amountSense(a: {
  bill: number | null;
  cost: number | null;
  received?: number | null;
  /** Money already received on the job: a bill set below it is asked about, never cut silently. */
  paid?: number | null;
  usual?: { total: number; usual: number } | null;
  charge?: boolean;
  /** The work said with the bill ("bulb badla"): small work billed tens of thousands is asked about. */
  work?: string | null;
}): Sense | null {
  const { bill, cost } = a;
  if (bill === null || bill <= 0) return null;
  const [b, c] = [rs(bill), rs(cost ?? 0)];
  if (a.paid && a.paid > bill)
    return {
      kind: "bill_below_paid",
      severity: "ask",
      why: `bill ${bill} is below the ${a.paid} already paid`,
      line: {
        en: `Paid ${rs(a.paid)} but the bill would be ${b}: is that right?`,
        hi: `${rs(a.paid)} मिल चुके हैं पर बिल ${b} होगा: क्या यह सही है?`,
        kn: `${rs(a.paid)} ಬಂದಿದೆ ಆದರೆ ಬಿಲ್ ${b} ಆಗುತ್ತದೆ: ಇದು ಸರಿಯೇ?`,
        bn: `${rs(a.paid)} পাওয়া গেছে কিন্তু বিল হবে ${b}: এটা কি ঠিক?`,
        ta: `${rs(a.paid)} வந்துள்ளது ஆனால் பில் ${b} ஆகும்: இது சரியா?`,
      },
    };
  if (cost !== null && cost > 0) {
    if (bill >= cost * SENSE_HIGH_RATIO && bill - cost >= SENSE_HIGH_EXTRA)
      return {
        kind: "bill_high",
        severity: "ask",
        why: `bill ${bill} is ${SENSE_HIGH_RATIO}x or more of cost ${cost}`,
        line: {
          en: `Parts ${c} but bill ${b}: is that right?`,
          hi: `पुर्ज़े ${c} पर बिल ${b}: क्या यह सही है?`,
          kn: `ಬಿಡಿಭಾಗ ${c} ಆದರೆ ಬಿಲ್ ${b}: ಇದು ಸರಿಯೇ?`,
          bn: `যন্ত্রাংশ ${c} কিন্তু বিল ${b}: এটা কি ঠিক?`,
          ta: `பாகங்கள் ${c} ஆனால் பில் ${b}: இது சரியா?`,
        },
      };
    if (bill < cost * SENSE_LOSS_SHARE)
      return {
        kind: "bill_low",
        severity: "ask",
        why: `bill ${bill} is under half of cost ${cost}`,
        line: {
          en: `Cost ${c} but bill only ${b}: is that right?`,
          hi: `खर्च ${c} पर बिल सिर्फ़ ${b}: क्या यह सही है?`,
          kn: `ಖರ್ಚು ${c} ಆದರೆ ಬಿಲ್ ಕೇವಲ ${b}: ಇದು ಸರಿಯೇ?`,
          bn: `খরচ ${c} কিন্তু বিল মাত্র ${b}: এটা কি ঠিক?`,
          ta: `செலவு ${c} ஆனால் பில் ${b} மட்டும்: இது சரியா?`,
        },
      };
  } else {
    if (a.charge !== false && bill >= SENSE_HUGE_BILL)
      return {
        kind: "bill_huge",
        severity: "ask",
        why: `bill ${bill} is very large and no cost is known`,
        line: {
          en: `Bill ${b} is very large: is that right?`,
          hi: `बिल ${b} बहुत बड़ा है: क्या यह सही है?`,
          kn: `ಬಿಲ್ ${b} ತುಂಬಾ ದೊಡ್ಡದು: ಇದು ಸರಿಯೇ?`,
          bn: `বিল ${b} খুব বড়: এটা কি ঠিক?`,
          ta: `பில் ${b} மிகப் பெரியது: இது சரியா?`,
        },
      };
    if (a.charge !== false && bill >= SENSE_SMALL_WORK_MAX && a.work && SMALL_WORK.test(a.work))
      return {
        kind: "bill_small_work",
        severity: "ask",
        why: `bill ${bill} is large for small work`,
        line: {
          en: `Bill ${b} for this work: is that right?`,
          hi: `इस काम का बिल ${b}: क्या यह सही है?`,
          kn: `ಈ ಕೆಲಸಕ್ಕೆ ಬಿಲ್ ${b}: ಇದು ಸರಿಯೇ?`,
          bn: `এই কাজের বিল ${b}: এটা কি ঠিক?`,
          ta: `இந்த வேலைக்கு பில் ${b}: இது சரியா?`,
        },
      };
    if (a.charge !== false && bill < SENSE_TINY_BILL)
      return {
        kind: "bill_tiny",
        severity: "ask",
        why: `charge ${bill} is tiny`,
        line: {
          en: `Bill only ${b}: is that right?`,
          hi: `बिल सिर्फ़ ${b}: क्या यह सही है?`,
          kn: `ಬಿಲ್ ಕೇವಲ ${b}: ಇದು ಸರಿಯೇ?`,
          bn: `বিল মাত্র ${b}: এটা কি ঠিক?`,
          ta: `பில் ${b} மட்டும்: இது சரியா?`,
        },
      };
  }
  const u = a.usual;
  if (
    u &&
    u.usual > 0 &&
    (u.total > SENSE_USUAL_FACTOR * u.usual || u.total * SENSE_USUAL_FACTOR < u.usual)
  ) {
    const [t, us] = [rs(u.total), rs(u.usual)];
    return {
      kind: "off_usual",
      severity: "warn",
      why: `total ${u.total} is far from the shop's usual ${u.usual}`,
      line: all(
        (l) =>
          ({
            en: `Bill ${t} is far from your usual ${us} for this work.`,
            hi: `बिल ${t} इस काम के आपके आम ${us} से बहुत अलग है।`,
            kn: `ಬಿಲ್ ${t} ಈ ಕೆಲಸದ ನಿಮ್ಮ ಸಾಮಾನ್ಯ ${us} ಕ್ಕಿಂತ ತುಂಬಾ ಭಿನ್ನ.`,
            bn: `বিল ${t} এই কাজের আপনার সাধারণ ${us} থেকে অনেক আলাদা।`,
            ta: `பில் ${t} இந்த வேலைக்கான உங்கள் வழக்கமான ${us}-இலிருந்து மிகவும் மாறுபடுகிறது.`,
          })[l],
      ),
    };
  }
  return null;
}

/** The card that asks instead of saving: one choice, Yes re-sends exactly the sentence (a tap is source "choice", which
 * the pipeline never asks about again); No just closes the card, nothing was saved. */
export function senseOutcome(
  s: Sense,
  text: string,
  jobId: number | null,
): { card: Extract<Card, { kind: "question" }>; reply: Line; parts: { title: Line; line: Line } } {
  return {
    card: {
      kind: "question",
      about: "money",
      choices: [
        {
          title: s.line.en,
          subtitle: "",
          text,
          title_t: s.line,
          ...(jobId !== null && { job_id: jobId }),
        },
      ],
    },
    reply: s.line,
    parts: {
      title: all(
        (l) =>
          ({
            en: "Check the amounts",
            hi: "रकम जाँच लीजिए",
            kn: "ಮೊತ್ತ ಪರಿಶೀಲಿಸಿ",
            bn: "টাকার অঙ্ক দেখুন",
            ta: "தொகையைச் சரிபாருங்கள்",
          })[l],
      ),
      line: s.line,
    },
  };
}
