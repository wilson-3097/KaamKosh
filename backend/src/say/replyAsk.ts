// Replies 40 to 50 of design 4.5: the chat's answers (P1 item 11). Kept apart from reply.ts so the two merge
// easily. Hindi is in Devanagari (Appendix A); tests compare the English line. Numbers come only from the count.
// No template says that something "is not" so (design 6.7): data that is missing is unavailable, absent or
// insufficient.
// kn, bn, ta, mr, te: draft, needs native review. A period without its kn, bn, ta, mr, te label falls back to English.
import type { Line } from "@kaamkosh/shared/strings";
import type { Measure, Period } from "@kaamkosh/shared/types";
import { JOB_3, type L3, STOP, tri } from "./lang3.ts";

/** ₹ amounts with Indian grouping: 16900 is "16,900", 1234567 is "12,34,567". */
export function rupees(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}` : s;
  return `${n < 0 ? "-" : ""}₹${grouped}`;
}
const jobsEn = (n: number) => `${n} job${n === 1 ? "" : "s"}`;
/** A value of a measure: money, or a count of jobs. */
const valueHi = (m: Measure, v: number) => (m === "jobs" ? `${v} जॉब` : rupees(v));
const valueEn = (m: Measure, v: number) => (m === "jobs" ? jobsEn(v) : rupees(v));

/** The period's label in kn, bn, ta, mr or te, else English. */
const pl = (p: Period, l: L3): string => p[`label_${l}`] ?? p.label_en;
/** A value of a measure in kn, bn, ta, mr, te: money, or a count of jobs. */
const value3 = (m: Measure, v: number, l: L3) => (m === "jobs" ? `${v} ${JOB_3[l]}` : rupees(v));
const pick = (l: L3, kn: string, bn: string, ta: string, mr: string, te: string) =>
  ({ kn, bn, ta, mr, te })[l];

/** 40: earned, with the spending line when parts were bought. */
export function r40(p: Period, earned: number, n: number, spent: number | null): Line {
  const kept = spent === null ? null : earned - spent;
  return {
    hi:
      `${p.label_hi} में ${rupees(earned)} का बिल, ${n} जॉब।` +
      (spent === null
        ? ""
        : ` मेरी लागत ${rupees(spent)}, ${(kept ?? 0) < 0 ? "नुकसान" : "मुनाफ़ा"} ${rupees(Math.abs(kept ?? 0))}।`),
    en:
      `${p.label_en}: billed ${rupees(earned)} across ${jobsEn(n)}.` +
      (spent === null
        ? ""
        : ` My cost ${rupees(spent)}, ${(kept ?? 0) < 0 ? "loss" : "profit"} ${rupees(Math.abs(kept ?? 0))}.`),
    ...tri((l) => {
      const s2 = rupees(spent ?? 0);
      const k2 = rupees(Math.abs(kept ?? 0));
      const loss = (kept ?? 0) < 0;
      return (
        pick(
          l,
          `${pl(p, l)}: ${n} job ನಿಂದ ${rupees(earned)} ಗಳಿಕೆ.`,
          `${pl(p, l)}: ${n}টা job থেকে ${rupees(earned)} আয়।`,
          `${pl(p, l)}: ${n} job-இலிருந்து ${rupees(earned)} வருமானம்.`,
          `${pl(p, l)}: ${n} जॉबमधून ${rupees(earned)} कमाई.`,
          `${pl(p, l)}: ${n} జాబ్స్ నుండి ${rupees(earned)} సంపాదన.`,
        ) +
        (spent === null
          ? ""
          : pick(
              l,
              ` ಪಾರ್ಟ್ಸ್ ಮೇಲೆ ${s2} ಖರ್ಚು, ${k2} ${loss ? "ನಷ್ಟ" : "ಉಳಿದಿದೆ"}.`,
              ` পার্টসে ${s2} খরচ, ${k2} ${loss ? "লোকসান" : "থেকেছে"}।`,
              ` பார்ட்ஸுக்கு ${s2} செலவு, ${k2} ${loss ? "நஷ்டம்" : "மீதம்"}.`,
              ` पार्ट्सवर ${s2} खर्च, ${k2} ${loss ? "तोटा" : "उरले"}.`,
              ` పార్ట్స్ పై ${s2} ఖర్చు, ${k2} ${loss ? "నష్టం" : "మిగిలింది"}.`,
            ))
      );
    }),
  };
}
export const r41 = (p: Period, spent: number, n: number): Line => ({
  hi: `${p.label_hi} में मेरी लागत ${rupees(spent)}, ${n} जॉब में।`,
  en: `${p.label_en}: my cost ${rupees(spent)}, across ${jobsEn(n)}.`,
  ...tri((l) =>
    pick(
      l,
      `${pl(p, l)}: ಪಾರ್ಟ್ಸ್ ಮೇಲೆ ${rupees(spent)} ಖರ್ಚು, ${n} job ನಲ್ಲಿ.`,
      `${pl(p, l)}: পার্টসে ${rupees(spent)} খরচ, ${n}টা job-এ।`,
      `${pl(p, l)}: பார்ட்ஸுக்கு ${rupees(spent)} செலவு, ${n} job-இல்.`,
      `${pl(p, l)}: पार्ट्सवर ${rupees(spent)} खर्च, ${n} जॉबमध्ये.`,
      `${pl(p, l)}: పార్ట్స్ పై ${rupees(spent)} ఖర్చు, ${n} జాబ్స్ లో.`,
    ),
  ),
});
export const r42 = (pending: number, n: number): Line => ({
  hi: `${rupees(pending)} बाकी है, ${n} जॉब का।`,
  en: `${rupees(pending)} pending, on ${jobsEn(n)}.`,
  kn: `${rupees(pending)} ಬಾಕಿ ಇದೆ, ${n} job ನಲ್ಲಿ.`,
  bn: `${rupees(pending)} বাকি, ${n}টা job-এর।`,
  ta: `${rupees(pending)} பாக்கி, ${n} job-இல்.`,
  mr: `${rupees(pending)} बाकी, ${n} जॉबचे.`,
  te: `${rupees(pending)} బాకీ, ${n} జాబ్స్ లో.`,
});
export const r43 = (p: Period, top: Line, value: number, n: number): Line => ({
  hi: `${p.label_hi} में ${top.hi} से सबसे ज़्यादा: ${rupees(value)}, ${n} जॉब।`,
  en: `${p.label_en}: most from ${top.en}, ${rupees(value)} from ${jobsEn(n)}.`,
  ...tri((l) => {
    const t = top[l] ?? top.en;
    return pick(
      l,
      `${pl(p, l)}: ${t} ನಿಂದ ಅತಿ ಹೆಚ್ಚು: ${rupees(value)}, ${n} job.`,
      `${pl(p, l)}: সবচেয়ে বেশি ${t} থেকে: ${rupees(value)}, ${n}টা job।`,
      `${pl(p, l)}: அதிகம் ${t}-இலிருந்து: ${rupees(value)}, ${n} job.`,
      `${pl(p, l)}: सर्वाधिक ${t} कडून: ${rupees(value)}, ${n} जॉब.`,
      `${pl(p, l)}: ఎక్కువగా ${t} నుండి: ${rupees(value)}, ${n} జాబ్స్.`,
    );
  }),
});
export const r44 = (k: number, unit: "month" | "week"): Line => ({
  hi: `पिछले ${k} ${unit === "month" ? "महीने" : "हफ़्ते"} का हिसाब।`,
  en: `The last ${k} ${unit}${k === 1 ? "" : "s"}.`,
  ...tri((l) =>
    unit === "month"
      ? pick(
          l,
          `ಕಳೆದ ${k} ತಿಂಗಳ ಲೆಕ್ಕ.`,
          `গত ${k} মাসের হিসাব।`,
          `கடந்த ${k} மாத கணக்கு.`,
          `मागील ${k} महिन्यांचा हिशोब.`,
          `గత ${k} నెలల లెక్క.`,
        )
      : pick(
          l,
          `ಕಳೆದ ${k} ವಾರದ ಲೆಕ್ಕ.`,
          `গত ${k} সপ্তাহের হিসাব।`,
          `கடந்த ${k} வார கணக்கு.`,
          `मागील ${k} आठवड्यांचा हिशोब.`,
          `గత ${k} వారాల లెక్క.`,
        ),
  ),
});
export function r45(
  m: Measure,
  now: Period,
  nowValue: number,
  before: Period,
  beforeValue: number,
): Line {
  const diff = Math.abs(nowValue - beforeValue);
  const more = nowValue >= beforeValue;
  return {
    hi: `${now.label_hi} में ${valueHi(m, nowValue)}, ${before.label_hi} में ${valueHi(m, beforeValue)}। ${valueHi(m, diff)} ${more ? "ज़्यादा" : "कम"}।`,
    en: `${now.label_en}: ${valueEn(m, nowValue)}. ${before.label_en}: ${valueEn(m, beforeValue)}. ${valueEn(m, diff)} ${more ? "more" : "less"}.`,
    ...tri((l) => {
      const w = pick(
        l,
        more ? "ಹೆಚ್ಚು" : "ಕಡಿಮೆ",
        more ? "বেশি" : "কম",
        more ? "அதிகம்" : "குறைவு",
        more ? "जास्त" : "कमी",
        more ? "ఎక్కువ" : "తక్కువ",
      );
      return `${pl(now, l)}: ${value3(m, nowValue, l)}${STOP[l]} ${pl(before, l)}: ${value3(m, beforeValue, l)}${STOP[l]} ${value3(m, diff, l)} ${w}${STOP[l]}`;
    }),
  };
}
export const r46jobs = (p: Period, n: number): Line => ({
  hi: `${p.label_hi} में ${n} जॉब।`,
  en: `${p.label_en}: ${jobsEn(n)}.`,
  kn: `${pl(p, "kn")}: ${n} job.`,
  bn: `${pl(p, "bn")}: ${n}টা job।`,
  ta: `${pl(p, "ta")}: ${n} job.`,
  mr: `${pl(p, "mr")}: ${n} जॉब.`,
  te: `${pl(p, "te")}: ${n} జాబ్స్.`,
});
export const r46average = (p: Period, avg: number): Line => ({
  hi: `${p.label_hi} में एक जॉब का औसत ${rupees(avg)}।`,
  en: `${p.label_en}: ${rupees(avg)} a job on average.`,
  kn: `${pl(p, "kn")}: ಒಂದು job ಗೆ ಸರಾಸರಿ ${rupees(avg)}.`,
  bn: `${pl(p, "bn")}: প্রতি job-এ গড় ${rupees(avg)}।`,
  ta: `${pl(p, "ta")}: ஒரு job-க்கு சராசரி ${rupees(avg)}.`,
  mr: `${pl(p, "mr")}: एका जॉबमागे सरासरी ${rupees(avg)}.`,
  te: `${pl(p, "te")}: ఒక జాబ్ కు సగటు ${rupees(avg)}.`,
});
export const r47 = (): Line => ({
  hi: "यह जानकारी अभी अनुपलब्ध है। ऐसे पूछिए: पिछले महीने कितना कमाया?",
  en: "That information is unavailable here. Try: how much did I earn last month?",
  kn: "ಈ ಮಾಹಿತಿ ಇಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ. ಹೀಗೆ ಕೇಳಿ: ಕಳೆದ ತಿಂಗಳು ಎಷ್ಟು ಗಳಿಸಿದೆ?",
  bn: "এই তথ্য এখানে পাওয়া যায় না। এভাবে জিজ্ঞেস করুন: গত মাসে কত আয় হয়েছে?",
  ta: "இந்த தகவல் இங்கே கிடைக்காது. இப்படி கேளுங்கள்: கடந்த மாதம் எவ்வளவு சம்பாதித்தேன்?",
  mr: "ही माहिती इथे उपलब्ध नाही. असे विचारा: मागील महिन्यात किती कमावले?",
  te: "ఈ సమాచారం ఇక్కడ అందుబాటులో లేదు. ఇలా అడగండి: గత నెల ఎంత సంపాదించాను?",
});
export const r48 = (): Line => ({
  hi: "यहाँ हिसाब पूछिए। काम लिखने के लिए काम पर बोलिए।",
  en: "Ask about your accounts here. To log work, speak on Jobs.",
  kn: "ಇಲ್ಲಿ ಲೆಕ್ಕದ ಬಗ್ಗೆ ಕೇಳಿ. ಕೆಲಸ ಬರೆಯಲು job ಪುಟದಲ್ಲಿ ಮಾತನಾಡಿ.",
  bn: "এখানে হিসাব নিয়ে জিজ্ঞেস করুন। কাজ লিখতে job পেজে বলুন।",
  ta: "இங்கே கணக்கைப் பற்றி கேளுங்கள். வேலை எழுத job பக்கத்தில் பேசுங்கள்.",
  mr: "इथे हिशोबाबद्दल विचारा. काम लिहिण्यासाठी जॉब पानावर बोला.",
  te: "ఇక్కడ లెక్కల గురించి అడగండి. పని రాయడానికి జాబ్ పేజీలో మాట్లాడండి.",
});
export const r49 = (p: Period): Line => ({
  hi: `${p.label_hi} में रिकॉर्ड खाली है।`,
  en: `No records for ${p.label_en}.`,
  kn: `${pl(p, "kn")}: ದಾಖಲೆ ಇಲ್ಲ.`,
  bn: `${pl(p, "bn")}-এ কোনো রেকর্ড নেই।`,
  ta: `${pl(p, "ta")}: பதிவு எதுவும் இல்லை.`,
  mr: `${pl(p, "mr")}: नोंद नाही.`,
  te: `${pl(p, "te")}: రికార్డ్ ఏదీ లేదు.`,
});
export const r50 = (p: Period, what: "compare" | "average"): Line => ({
  hi: `${p.label_hi} में ${what === "compare" ? "तुलना" : "औसत"} के लिए रिकॉर्ड कम हैं।`,
  en: `${p.label_en}: too few records for ${what === "compare" ? "a comparison" : "an average"}.`,
  kn: `${pl(p, "kn")}: ${what === "compare" ? "ಹೋಲಿಕೆಗೆ" : "ಸರಾಸರಿಗೆ"} ದಾಖಲೆ ಸಾಕಾಗುವುದಿಲ್ಲ.`,
  bn: `${pl(p, "bn")}: ${what === "compare" ? "তুলনার" : "গড়ের"} জন্য রেকর্ড কম।`,
  ta: `${pl(p, "ta")}: ${what === "compare" ? "ஒப்பீட்டுக்கு" : "சராசரிக்கு"} பதிவுகள் போதாது.`,
  mr: `${pl(p, "mr")}: ${what === "compare" ? "तुलनेसाठी" : "सरासरीसाठी"} नोंदी पुरेशा नाहीत.`,
  te: `${pl(p, "te")}: ${what === "compare" ? "పోలికకు" : "సగటుకు"} రికార్డులు సరిపోవు.`,
});
/** On the Jobs mic, a Hisaab question opens the chat (card open_chat); the chat then speaks the answer. */
export const openChatLine = (): Line => ({
  hi: "हिसाब चैट में देखिए।",
  en: "Answering in the chat.",
  kn: "ಚಾಟ್ ನಲ್ಲಿ ಉತ್ತರಿಸುತ್ತೇನೆ.",
  bn: "চ্যাটে উত্তর দিচ্ছি।",
  ta: "சாட்டில் பதில் சொல்கிறேன்.",
  mr: "चॅटमध्ये उत्तर देत आहे.",
  te: "చాట్ లో సమాధానం చెబుతున్నాను.",
});
